import { EditorChoice } from "../extensions/editor-choice";
import { PiTerminal } from "../extensions/pi-terminal";
import { useExtensionEditor } from "../extensions/use-extension-editor";
import { useExtensionBindings } from "../extensions/use-extension-bindings";
import { ExtensionWidgets } from "../extensions/extension-host";
import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { type ReactNode, useId, useRef, useState } from "react";
import { isolateHistory } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import { ArrowUp, Square } from "lucide-react";
import {
  defaultWorkspacePreferences,
  formatConversationQuotes,
  type ChatImage,
  type ComposerModelChoice,
  type MethodParams,
  type PromptMention,
  type QueuedMessage,
} from "@pi-desktop/protocol";
import { emptyQuotes, restoreConversationDraft, useQuoteDrafts } from "../conversation/side-chat/quote-drafts";
import { QuoteReferences } from "../conversation/side-chat/quote-references";
import { AddMenu } from "./add-menu";
import { ComposerAttachments } from "./composer-attachments";
import { ComposerQueue } from "./composer-queue";
import { ModelPicker, type ModelPickerHandle } from "./model-picker";
import { imageInputAccept, useDraftImages } from "./use-draft-images";
import { modelChoiceFor, useWorkspaceStore } from "../workspace/store";
import { useRemoteHosts } from "../remote/remote-hosts";
import { usePreferences } from "../settings/preferences";
import { ProjectFilePicker } from "../files/project-file-picker";
import { useThreads } from "../threads/queries";
import { useComposerOptions } from "./composer-options";
import { CommandDialogs } from "./commands/command-dialogs";
import { ProjectTrustDialog } from "./commands/project-trust-dialog";
import { useComposerCommands } from "./commands/use-composer-commands";
import { CompletionMenu, type CompletionItem } from "./completion/completion-menu";
import { parseSlashCommand, type InputToken } from "./completion/input-token";
import { useInputCompletion } from "./completion/use-input-completion";
import { ComposerInput, isComposerSendKey } from "./input/composer-input";
import {
  composerClipboardText,
  encodeMention,
  readComposerDocument,
  writeComposerDocument,
  type DraftReference,
} from "./input/composer-document";
import { useModelDefaults, type SaveModelDefault } from "./use-model-defaults";
import "./composer-tokens.css";
import styles from "./composer-layout.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";
import { Alert } from "@pi-desktop/ui/components/alert";

type QueueMode = MethodParams<"chat.enqueue">["mode"];

interface ComposerProps {
  /** 草稿 key：首页用固定值，会话页用会话 id，切换会话互不影响。 */
  draftKey: string;
  projectId: string | null;
  threadId?: string;
  leadingAction?: ReactNode;
  placeholder?: string;
  running?: boolean;
  queuedMessages?: readonly QueuedMessage[];
  /** 返回 false 表示没有真正发出，保留草稿。 */
  onSubmit: (
    text: string,
    images: ChatImage[] | undefined,
    choice: ComposerModelChoice,
    options: { references?: string[]; mode?: QueueMode },
  ) => void | boolean | Promise<void | boolean>;
  onStop?: () => void | Promise<void>;
}

const sendButton =
  "cursor-interaction size-token-button-composer flex shrink-0 items-center justify-center rounded-full bg-composer-primary p-0.5 text-composer-primary focus-visible:outline-2 focus-visible:outline-background-composer-primary disabled:cursor-default disabled:opacity-40";
const noReferences: DraftReference[] = [];

export function Composer({
  draftKey,
  projectId,
  threadId,
  leadingAction,
  placeholder: customPlaceholder,
  running,
  queuedMessages,
  onSubmit,
  onStop,
}: ComposerProps) {
  const { t } = useLingui();
  const inputId = useId();
  const placeholder = customPlaceholder ?? t`Ask anything`;
  const draft = useWorkspaceStore((state) => state.drafts[draftKey] ?? "");
  const quotes = useQuoteDrafts((state) => state.drafts[draftKey]) ?? emptyQuotes;
  const setDraft = useWorkspaceStore((state) => state.setDraft);
  const input = useRef<EditorView>(null);
  const modelPicker = useRef<ModelPickerHandle>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [pickerOpen, setPickerOpen] = useState(false);
  const referenceKey = JSON.stringify([draftKey, projectId]);
  const revision = useRemoteHosts((state) => state.revision);
  const editorKey = JSON.stringify([referenceKey, revision]);
  const references = useComposerOptions((state) => state.references[referenceKey]) ?? noReferences;
  const filePaths = new Set(references.filter(({ kind }) => kind !== "skill").map(({ path }) => path));
  const setReferences = useComposerOptions((state) => state.setReferences);
  const sendWithEnter = usePreferences().data?.sendWithEnter ?? defaultWorkspacePreferences.sendWithEnter;
  const attachments = useDraftImages(draftKey);
  const value = writeComposerDocument(draft, references);
  const text = composerClipboardText(value).trim();
  const thread = useThreads().data?.find((item) => item.id === threadId);
  const hasFileScope = projectId !== null || threadId !== undefined;
  const defaults = useModelDefaults(projectId);
  const composerError = attachments.error ?? error ?? (defaults.error && errorMessage(defaults.error));
  const saveDefault: SaveModelDefault | undefined = threadId
    ? undefined
    : (change) => {
        setError(undefined);
        return defaults.mutateAsync(change);
      };
  const commands = useComposerCommands({ draftKey, projectId, threadId, picker: modelPicker, saveDefault });
  const bindings = useExtensionBindings(threadId);
  const extension = useExtensionEditor(threadId, draft);
  const completion = useInputCompletion({
    view: input,
    providerId: extension.state?.completion,
    argumentCommands: bindings.completions,
    scope: { projectId, threadId },
    editorKey,
    hasFileScope,
    commands: commands.commands,
    onPick: applyCompletion,
  });

  async function perform(action: () => void | Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? errorMessage(cause) : t`The operation failed. Try again.`);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function submit(mode?: QueueMode, textOverride?: string) {
    const submitted = (textOverride ?? text).trim();
    if (defaults.isPending) return;
    const slash = parseSlashCommand(submitted);
    if (slash && commands.isBuiltin(slash.name)) return executeCommand(slash.name, slash.args);
    if (!submitted || (running && !mode) || commands.compacting || attachments.loading) return;
    return perform(async () => {
      const revision = useRemoteHosts.getState().revision;
      const images = attachments.images.map(({ mimeType, data }) => ({ mimeType, data }));
      const choice = modelChoiceFor(useWorkspaceStore.getState(), draftKey);
      const accepted = await onSubmit(
        formatConversationQuotes(submitted, quotes),
        images.length ? images : undefined,
        choice,
        {
          references: filePaths.size ? [...filePaths] : undefined,
          mode,
        },
      );
      if (accepted === false || useRemoteHosts.getState().revision !== revision) return;
      if (quotes.length) useQuoteDrafts.getState().remove(draftKey, quotes);
      const current = useComposerOptions.getState().references[referenceKey];
      if (current === references) setReferences(referenceKey, []);
      if (images.length) attachments.remove(attachments.images.map(({ id }) => id));
      if (useWorkspaceStore.getState().drafts[draftKey] === draft) {
        setDraft(draftKey, "");
      }
    });
  }

  function executeCommand(name: string, args: string) {
    return perform(async () => {
      const revision = useRemoteHosts.getState().revision;
      await commands.execute(name, args);
      if (useRemoteHosts.getState().revision === revision && useWorkspaceStore.getState().drafts[draftKey] === draft) {
        setDraft(draftKey, "");
      }
    });
  }

  function changeInput(value: string) {
    const next = readComposerDocument(value);
    if ((useWorkspaceStore.getState().drafts[draftKey] ?? "") !== next.text) setDraft(draftKey, next.text);
    const current = useComposerOptions.getState().references[referenceKey] ?? noReferences;
    if (
      current.length !== next.references.length ||
      current.some(
        ({ path, offset, kind }, index) =>
          path !== next.references[index].path ||
          offset !== next.references[index].offset ||
          (kind ?? "file") !== next.references[index].kind,
      )
    ) {
      setReferences(referenceKey, next.references);
    }
  }

  function replaceInput(from: number, to: number, insert: string, caret = insert.length) {
    input.current?.dispatch({
      changes: { from, to, insert },
      selection: { anchor: from + caret },
      scrollIntoView: true,
      annotations: isolateHistory.of("full"),
      userEvent: "input.complete",
    });
  }

  function insertReference(mention: PromptMention, from: number, to: number) {
    if (mention.kind === "file" && filePaths.size >= 20 && !filePaths.has(mention.target)) {
      setError(t`A message can reference up to 20 files`);
      return false;
    }
    replaceInput(from, to, encodeMention(mention));
    return true;
  }

  function applyCompletion(item: CompletionItem, token: InputToken, activate: boolean) {
    const editor = input.current;
    if (!editor) return;
    const tail = editor.state.doc.sliceString(token.end);
    if (item.kind === "command") {
      if (item.argumentValue !== undefined) {
        replaceInput(token.start, token.end, item.argumentValue);
        editor.focus();
        return;
      }
      if (item.builtin && activate) {
        void executeCommand(item.name, readComposerDocument(tail).text.trim());
        return;
      }
      if (item.name.startsWith("skill:")) {
        insertReference({ kind: "skill", target: item.name.slice("skill:".length) }, token.start, token.end);
        editor.focus();
        return;
      }
      const hasSpace = /^\s/u.test(tail);
      const inserted = `/${item.name}${hasSpace ? "" : " "}`;
      replaceInput(token.start, token.end, inserted, inserted.length + Number(hasSpace));
    } else {
      const path = item.directory ? `${item.relativePath}/` : item.relativePath;
      insertReference({ kind: "file", target: path }, token.start, token.end);
    }
    editor.focus();
  }

  const terminal = threadId && extension.state?.editor;
  const stopButton =
    running || commands.compacting ? (
      <button
        type="button"
        className={sendButton}
        aria-label={t`Stop generating`}
        title={commands.compacting ? undefined : t`Enter to steer · Alt+Enter to queue a follow-up`}
        disabled={!commands.compacting && (busy || !onStop)}
        onClick={() => {
          if (commands.compacting) {
            void commands
              .stopCompaction()
              .catch((cause: unknown) =>
                setError(cause instanceof Error ? errorMessage(cause) : t`The operation failed. Try again.`),
              );
          } else if (onStop) void perform(onStop);
        }}
      >
        <Square size={14} fill="currentColor" strokeWidth={0} aria-hidden="true" />
      </button>
    ) : null;
  const extras = (
    <>
      {" "}
      {quotes.length > 0 && (
        <div className="max-h-40 overflow-y-auto px-3 pt-3 pb-1">
          <QuoteReferences quotes={quotes} onRemove={(quote) => useQuoteDrafts.getState().remove(draftKey, [quote])} />
        </div>
      )}
      <ComposerAttachments images={attachments.images} onRemove={(id) => attachments.remove([id])} />
    </>
  );
  return (
    <div className="relative" data-thread-composer={threadId}>
      {commands.dialog === "trust" && projectId !== null && (
        <ProjectTrustDialog projectId={projectId} threadId={threadId} onClose={commands.closeDialog} />
      )}
      {commands.dialog && commands.dialog !== "trust" && thread && (
        <CommandDialogs
          thread={thread}
          kind={commands.dialog}
          onClose={commands.closeDialog}
          onDraft={(value) => restoreConversationDraft(draftKey, value)}
        />
      )}
      {!terminal && completion.open && (
        <CompletionMenu
          id={completion.id}
          label={completion.label}
          items={completion.items}
          active={completion.active}
          status={completion.status}
          onHighlight={completion.setActive}
          onPick={(item) => completion.pick(item, true)}
        />
      )}
      {!terminal && pickerOpen && hasFileScope ? (
        <ProjectFilePicker
          key={referenceKey}
          projectId={projectId}
          threadId={threadId}
          selectFolders
          onClose={() => setPickerOpen(false)}
          onPick={(path) => {
            const editor = input.current;
            if (!editor) return;
            const { from, to } = editor.state.selection.main;
            if (insertReference({ kind: "file", target: path }, from, to)) {
              setPickerOpen(false);
              requestAnimationFrame(() => {
                if (input.current === editor) editor.focus();
              });
            }
          }}
        />
      ) : null}
      {composerError ? (
        <Alert variant="danger" className="mb-2">
          {composerError}
        </Alert>
      ) : null}
      {(commands.compacting || commands.copied) && (
        <p role="status" className="mb-2 text-sm text-tertiary">
          {commands.compacting ? t`Compacting context…` : t`Copied to clipboard`}
        </p>
      )}
      {threadId && extension.state?.editorChoice && (
        <div className="flex items-center justify-end gap-2 pb-2">
          <EditorChoice threadId={threadId} id={extension.state.editorChoice} terminal={!!terminal} />
          {terminal && stopButton}
        </div>
      )}
      {running && queuedMessages ? <ComposerQueue messages={queuedMessages} /> : null}
      {terminal && extras}
      {threadId && <ExtensionWidgets threadId={threadId} running={running} />}
      {threadId && terminal && extension.state ? (
        <PiTerminal
          threadId={threadId}
          id={terminal.id}
          lines={terminal.lines}
          columns={extension.state.columns}
          visible={!extension.state.screen && !extension.state.pending}
          onKey={bindings.onKeyDown}
          onSubmit={(value) => void submit(running ? "steer" : undefined, value)}
        />
      ) : (
        <div
          className={cn(styles.composerLayoutRoot, "gap-2")}
          data-composer-layout="multiline"
          data-composer-padding-variant="none"
          data-composer-radius-variant="default"
          data-composer-density="default"
          data-composer-surface-overflow="visible"
          data-composer-surface-variant="default"
          data-composer-utility-bar-variant="home"
          role="presentation"
        >
          <div className={styles.composerLayoutBody} data-composer-layout="multiline" data-composer-body="">
            {extras}
            <div
              className={styles.composerLayoutFooter}
              data-composer-footer-responsive=""
              data-composer-layout="multiline"
              data-composer-rows="stacked"
            >
              <div
                data-composer-input-row=""
                className={cn(styles.adaptiveFooterInput, "min-w-0 col-span-full row-start-1 -mx-2")}
              >
                <div
                  className={cn(
                    styles.composerLayoutInput,
                    "mb-(--spacing-composer-input-footer) flex-grow overflow-y-auto",
                  )}
                  data-composer-input=""
                >
                  <ComposerInput
                    key={editorKey}
                    id={inputId}
                    input={input}
                    value={value}
                    placeholder={placeholder}
                    listbox={completion.open ? completion.id : undefined}
                    activeOption={
                      completion.open && completion.items.length ? `${completion.id}-${completion.active}` : undefined
                    }
                    onChange={changeInput}
                    onExtensionKey={extension.key}
                    onCursorChange={(cursor) => {
                      if (cursor) extension.move(cursor.start);
                      completion.syncCursor(cursor);
                    }}
                    onPasteImages={(files) => void attachments.add(files, { fromClipboard: true })}
                    onKeyDown={(event) => {
                      if (bindings.onKeyDown(event) || completion.onKeyDown(event)) return true;
                      if (event.key !== "Enter") return false;
                      const modified = event.metaKey || event.ctrlKey;
                      if (running && !commands.compacting && !modified && !event.shiftKey) {
                        event.preventDefault();
                        void submit(event.altKey ? "followUp" : "steer");
                        return true;
                      }
                      if (!isComposerSendKey(event, sendWithEnter)) return false;
                      event.preventDefault();
                      void submit();
                      return true;
                    }}
                  />
                </div>
              </div>
              <div data-composer-leading-controls="true" className="min-w-0 col-start-1 row-start-2">
                <div className="flex min-w-0 items-center">
                  <input
                    ref={fileInput}
                    type="file"
                    accept={imageInputAccept}
                    multiple
                    hidden
                    onChange={(event) => {
                      void attachments.add(Array.from(event.currentTarget.files ?? []));
                      event.currentTarget.value = "";
                    }}
                  />
                  <AddMenu
                    onPickImages={() => fileInput.current?.click()}
                    onPickFile={hasFileScope ? () => setPickerOpen(true) : undefined}
                  />
                  {leadingAction}
                </div>
              </div>
              <div data-composer-trailing-controls="true" className="min-w-0 col-start-3 row-start-2">
                <div className="flex min-w-0 w-full items-center justify-end">
                  <div data-composer-model-controls="" className="flex min-w-0 flex-1 justify-end">
                    <ModelPicker
                      ref={modelPicker}
                      draftKey={draftKey}
                      projectId={projectId}
                      threadId={threadId}
                      saveDefault={saveDefault}
                      savingDefault={defaults.isPending}
                    />
                  </div>
                  <div data-composer-submit="" className="ms-2 flex shrink-0 items-center">
                    {stopButton ?? (
                      <button
                        type="button"
                        className={sendButton}
                        aria-label={t`Send`}
                        disabled={busy || defaults.isPending || !text || attachments.loading}
                        onClick={() => void submit()}
                      >
                        <ArrowUp size={18} strokeWidth={2.25} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {threadId && <ExtensionWidgets threadId={threadId} below />}
    </div>
  );
}
