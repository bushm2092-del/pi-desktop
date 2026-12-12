import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { DiffView } from "@pi-desktop/ui/components/diff-view";
import { Markdown } from "@pi-desktop/ui/components/markdown";
import { useCopyToClipboard } from "@pi-desktop/ui/lib/use-copy-to-clipboard";
import { lazy, Suspense, useLayoutEffect, useMemo, useState } from "react";
import { parsePatch } from "../../conversation/patch";
import { FilesPanel } from "../files/files-panel";
import { useMarkdownFileLinks } from "../files/use-markdown-file-links";
import { type FileTab, useRightPanelStore } from "../store";
import { DiscardFileDialog } from "./discard-file-dialog";
import { isMarkdownFile } from "./file-kind";
import { FileToolbar, type FileViewMode } from "./file-toolbar";
import { useFileDocument } from "./use-file-document";
import { useOriginMessage } from "./use-origin-message";
import css from "./file-editor.module.css";

const SourceEditor = lazy(() => import("./source-editor"));

export function FileWorkspace({ tab, active }: { tab: FileTab; active: boolean }) {
  const { t } = useLingui();
  const markdown = isMarkdownFile(tab.title);
  const [mode, setMode] = useState<FileViewMode>(markdown && tab.location ? "source" : tab.patch ? "diff" : "preview");
  const [sourceOpened, setSourceOpened] = useState(!markdown || Boolean(tab.location));
  const [wrap, setWrap] = useState(true);
  const [tree, setTree] = useState(false);
  const [refreshConfirm, setRefreshConfirm] = useState(false);
  const { copy, copied } = useCopyToClipboard();
  const backToMessage = useOriginMessage(tab.threadId, tab.messageId);
  const fileLinks = useMarkdownFileLinks({ ...tab, documentPath: tab.path });
  const document = useFileDocument(tab, active && mode !== "diff");
  const patch = useMemo(() => (tab.patch ? parsePatch(tab.patch) : []), [tab.patch]);
  const { file, content, dirty, saving, editable } = document;
  const error = document.saveError ?? file.error;
  const busy = saving || file.isFetching;
  const text = Boolean(file.data && !file.data.image);
  const loading = t`Loading file…`;

  useLayoutEffect(() => {
    useRightPanelStore.getState().setFileDirty(tab.id, dirty);
  }, [tab.id, dirty]);

  useLayoutEffect(() => {
    if (tab.location) {
      setSourceOpened(true);
      setMode((current) => current === "edit" ? current : markdown ? "source" : "preview");
    }
  }, [markdown, tab.location]);

  function selectMode(next: FileViewMode) {
    if (next === "edit" || next === "source") setSourceOpened(true);
    setMode(next);
  }

  function refresh() {
    if (dirty) setRefreshConfirm(true);
    else {
      if (mode === "diff") selectMode("preview");
      void document.reload();
    }
  }

  return (
    <section className={css.workspace} data-file-workspace>
      <FileToolbar
        path={tab.path}
        scope={tab}
        active={active}
        mode={mode}
        canEdit={editable}
        hasSource={markdown && Boolean(tab.location)}
        canDiff={Boolean(tab.patch)}
        tree={tree}
        wrap={wrap}
        canSave={dirty && editable}
        busy={busy}
        hasText={text}
        onMode={selectMode}
        onTree={() => setTree(!tree)}
        onWrap={() => setWrap(!wrap)}
        onCopy={() => void copy(content)}
        onReload={refresh}
        onSave={document.save}
        onBack={backToMessage}
      />
      {error ? (
        <p role="alert" className={css.error}>
          {errorMessage(error)}
        </p>
      ) : null}
      <div className={css.body}>
        <div className={css.document}>
          {mode === "diff" ? (
            <div className={css.preview}>
              <DiffView fileName={tab.title} lines={patch} />
            </div>
          ) : (
            <>
              {file.isPending && !file.error && (
                <p role="status" className={css.notice}>
                  {loading}
                </p>
              )}
              {file.data?.truncated && (
                <p className={css.notice}>{t`This file is too long to preview in full.`}</p>
              )}
              {file.data?.image && (
                <div className={css.preview}>
                  <img
                    alt={tab.title}
                    src={`data:${file.data.image};base64,${file.data.content}`}
                    className="mx-auto max-w-full object-contain"
                  />
                </div>
              )}
              {text && markdown && mode === "preview" && (
                <article className={css.preview}>
                  {content.trim() ? (
                    <Markdown fileLinks={fileLinks}>{content}</Markdown>
                  ) : (
                    <p className={css.notice}>{t`This file is empty`}</p>
                  )}
                </article>
              )}
            </>
          )}
          {text && sourceOpened && (
            <div className={css.source} hidden={mode === "diff" || (markdown && mode === "preview")}>
              <Suspense
                fallback={
                  <p role="status" className={css.notice}>
                    {loading}
                  </p>
                }
              >
                <SourceEditor
                  title={tab.title}
                  value={content}
                  wrap={wrap}
                  location={active && mode !== "diff" && !(markdown && mode === "preview") ? tab.location : undefined}
                  editable={active && mode === "edit" && editable && !busy}
                  onChange={document.change}
                  onSave={document.save}
                />
              </Suspense>
            </div>
          )}
        </div>
        {tree && (
          <div className={css.tree} role="region" aria-label={t`Workspace files`}>
            <FilesPanel tab={tab} active={active} selectedFile={tab.path} />
          </div>
        )}
      </div>
      {dirty || copied || saving ? (
        <footer role="status" className={css.status}>
          {saving ? t`Saving…` : copied ? t`Copied` : t`Unsaved changes`}
        </footer>
      ) : null}
      <DiscardFileDialog
        file={refreshConfirm ? tab.title : null}
        onCancel={() => setRefreshConfirm(false)}
        onDiscard={() => {
          setRefreshConfirm(false);
          if (mode === "diff") selectMode("preview");
          void document.reload();
        }}
      />
    </section>
  );
}
