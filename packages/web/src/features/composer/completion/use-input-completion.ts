import { useLingui } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { useProvider } from "./use-provider";
import type { EditorView } from "@codemirror/view";
import { type RefObject, useId, useState } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import type { ProjectFilesScope } from "../../files/project-file-search";
import { maskEditorMentions } from "../input/composer-document";
import type { ComposerCursor } from "../input/composer-input";
import type { CompletionItem } from "./completion-menu";
import { inputToken, type InputToken } from "./input-token";
import { useFileCompletion } from "./use-file-completion";

type CommandItem = Extract<CompletionItem, { kind: "command" }>;

function completionToken(
  { value, start, end, skillStart }: ComposerCursor,
  argumentCommands?: string[],
): InputToken | undefined {
  const match = start === end && /^\/([^\s/]+) ([^\n]*)$/u.exec(value.slice(0, start));
  if (match && argumentCommands?.includes(match[1])) {
    return { kind: "command", leading: true, argumentFor: match[1], query: match[2], start: match[1].length + 2, end };
  }
  const token = inputToken(maskEditorMentions(value), start, end);
  if (token?.kind === "command" && token.start === skillStart) return;
  return token;
}

export function useInputCompletion({
  scope,
  providerId,
  view,
  argumentCommands,
  editorKey,
  hasFileScope,
  commands,
  onPick,
}: {
  scope: ProjectFilesScope;
  providerId?: string;
  view: RefObject<EditorView | null>;
  argumentCommands?: string[];
  editorKey: string;
  hasFileScope: boolean;
  commands: CommandItem[];
  onPick(item: CompletionItem, token: InputToken, activate: boolean): void;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const id = useId();
  const provider = useProvider(scope.threadId, providerId, view);
  const [cursor, setCursor] = useState<{ token: InputToken; editorKey: string }>();
  const [highlight, setHighlight] = useState({ token: "", index: 0 });
  const [dismissed, setDismissed] = useState("");
  const token = cursor?.editorKey === editorKey ? cursor.token : undefined;
  const tokenKey = token ? JSON.stringify([token.kind, token.start, token.query, token.argumentFor, editorKey]) : "";
  const requested = !!token && tokenKey !== dismissed;
  const args = useQuery({
    queryKey: ["extension-arguments", scope.threadId, token?.argumentFor, token?.argumentFor && token.query],
    enabled: requested && !!scope.threadId && !!token.argumentFor,
    queryFn: () =>
      rpc.request("extensions.complete", {
        threadId: scope.threadId!,
        name: token!.argumentFor!,
        prefix: token!.query,
      }),
    staleTime: 0,
    gcTime: 0,
  });
  const nativeOpen = requested && (!token.argumentFor || !!args.data?.length);
  const batch = provider.batch;
  const open = nativeOpen || !!batch;
  const commandOpen = nativeOpen && token.kind === "command";
  const skillOnly = nativeOpen && (token.kind === "command" ? !token.leading : token.query.startsWith("skill:"));
  const fileOpen = nativeOpen && token.kind === "file" && !skillOnly;
  const resources = useQuery({
    queryKey: ["composer-commands", scope.projectId, scope.threadId],
    queryFn: () => rpc.request("composer.commands", scope),
    enabled: (commandOpen && !token?.argumentFor) || skillOnly,
    staleTime: 0,
  });
  const files = useFileCompletion(hasFileScope ? scope : undefined, fileOpen ? token.query : undefined);
  const dynamic: CommandItem[] = (resources.data ?? [])
    .filter(({ name }) => !commands.some((command) => command.name === name))
    .map((command) => ({ ...command, kind: "command" }));
  const needle = token?.query.toLocaleLowerCase() ?? "";
  const items: CompletionItem[] = token?.argumentFor
    ? (args.data ?? []).map((item) => ({
        kind: "command",
        name: item.label,
        description: item.description ?? "",
        argumentValue: item.value,
      }))
    : commandOpen || skillOnly
      ? [...commands, ...dynamic]
          .filter(({ name }) => !skillOnly || name.startsWith("skill:"))
          .filter(
            ({ name, description }) =>
              name.toLocaleLowerCase().includes(needle) || description.toLocaleLowerCase().includes(needle),
          )
          .sort(
            (left, right) =>
              Number(right.name.toLocaleLowerCase().startsWith(needle)) -
              Number(left.name.toLocaleLowerCase().startsWith(needle)),
          )
      : fileOpen
        ? files.items.map((file) => ({ ...file, kind: "file" }))
        : [];
  if (batch)
    batch.items.forEach((item, suggestion) => {
      if (!items.some((existing) => existing.name === item.label))
        items.push({ kind: "command", name: item.label, description: item.description ?? "", suggestion });
    });
  const selectionKey = batch?.id ?? tokenKey;
  const active = highlight.token === selectionKey ? Math.min(highlight.index, items.length - 1) : 0;
  const setActive = (index: number) => setHighlight({ token: selectionKey, index });
  const pick = (item: CompletionItem, activate: boolean) => {
    if (item.kind === "command" && item.suggestion !== undefined) {
      void provider.pick(item.suggestion);
      return;
    }
    if (!token) return;
    provider.reset();
    setDismissed(tokenKey);
    onPick(item, token, activate);
  };
  const status = !nativeOpen
    ? undefined
    : commandOpen || skillOnly
      ? resources.error && items.length === 0
        ? errorMessage(resources.error)
        : items.length === 0 && !resources.isPending
          ? t`No matching commands`
          : undefined
      : !hasFileScope
        ? t`Choose a project to reference files`
        : files.error
          ? errorMessage(files.error)
          : files.pending
            ? t`Loading…`
            : items.length === 0
              ? t`No matching files`
              : undefined;

  return {
    id,
    open,
    label: !nativeOpen ? t`Extension suggestions` : commandOpen || skillOnly ? t`Commands` : t`Reference project files`,
    items,
    active,
    status,
    setActive,
    pick,
    syncCursor: (input?: ComposerCursor) => {
      provider.request(input);
      const token = input && completionToken(input, argumentCommands);
      setCursor(token ? { token, editorKey } : undefined);
      if (!token) setDismissed("");
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (!open) {
        if (
          event.key === "Tab" &&
          !event.shiftKey &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey &&
          provider.force()
        ) {
          event.preventDefault();
          return true;
        }
        return false;
      }
      const { key, shiftKey, altKey, ctrlKey, metaKey } = event;
      if (shiftKey || altKey || ctrlKey || metaKey) return false;
      if (key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        provider.reset();
        setDismissed(tokenKey);
      } else if (items.length && (key === "ArrowUp" || key === "ArrowDown")) {
        event.preventDefault();
        setActive((active + (key === "ArrowDown" ? 1 : -1) + items.length) % items.length);
      } else if (items.length && (key === "Tab" || key === "Enter")) {
        const selected = items[active];
        if (
          key === "Enter" &&
          selected.kind === "command" &&
          selected.suggestion === undefined &&
          !selected.builtin &&
          !token?.argumentFor &&
          selected.name === token?.query &&
          !selected.name.startsWith("skill:")
        )
          return false;
        event.preventDefault();
        pick(selected, key === "Enter");
      } else if ((fileOpen || resources.isPending) && key === "Enter") {
        event.preventDefault();
      } else {
        return false;
      }
      return true;
    },
  };
}
