import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { DiffStat } from "@pi-desktop/ui/components/diff-stat";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronsDownUp, ChevronsUpDown, ListTree, RefreshCw } from "lucide-react";
import { useId, useMemo, useState } from "react";
import { useFullMessages } from "../../conversation/use-full-messages";
import { useRpc } from "../../rpc/rpc-provider";
import filesCss from "../files/files-panel.module.css";
import { SearchResultTree } from "../files/search-result-tree";
import { type ChangesTab, useRightPanelStore } from "../store";
import { changedFiles, type ChangeRange } from "./change-files";
import { ChangeRow } from "./change-row";
import css from "./changes-panel.module.css";

export function ChangesPanel({ tab, active }: { tab: ChangesTab; active: boolean }) {
  const { t } = useLingui();
  return tab.threadId ? (
    <ThreadChangesPanel projectId={tab.projectId} threadId={tab.threadId} active={active} />
  ) : (
    <section className={css.workspace} data-changes-panel>
      <p className={css.notice}>{t`Open a chat to see its file changes.`}</p>
    </section>
  );
}

function ThreadChangesPanel({
  projectId,
  threadId,
  active,
}: {
  projectId: string | null;
  threadId: string;
  active: boolean;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const id = useId();
  const messages = useFullMessages(threadId, active);
  const root = useQuery({
    queryKey: ["file-root", projectId, threadId],
    queryFn: () => rpc.request("files.root", { projectId, threadId }),
    enabled: active,
  });
  const [range, setRange] = useState<ChangeRange>("last");
  const [treeOpen, setTreeOpen] = useState(true);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const [current, setCurrent] = useState<string>();
  const loading = messages.isPending || root.isPending;
  const files = useMemo(
    () => loading ? [] : changedFiles(messages.data ?? [], range, root.data?.path),
    [loading, messages.data, range, root.data?.path],
  );
  const needle = search.trim().toLocaleLowerCase();
  const shown = files.filter(({ label }) => !needle || label.toLocaleLowerCase().includes(needle));
  const totals = files.reduce(
    (sum, file) => ({
      added: sum.added + file.added,
      removed: sum.removed + file.removed,
    }),
    { added: 0, removed: 0 },
  );
  const allExpanded = shown.length > 0 && shown.every(({ label }) => expanded.has(label));
  const rowId = (index: number) => `${id}-change-${index}`;
  const labels = { last: t`Last turn`, all: t`All turns` };
  const scopeLabel = labels[range];
  const expandLabel = allExpanded ? t`Collapse all changes` : t`Expand all changes`;

  return (
    <section className={css.workspace} data-changes-panel aria-label={t`Changes`}>
      <header className={css.toolbar}>
        <div className={css.summary}>
          <Menu>
            <MenuTrigger asChild>
              <button type="button" className={css.range} aria-label={t`Change scope: ${scopeLabel}`}>
                {scopeLabel} <ChevronDown size={12} aria-hidden="true" />
              </button>
            </MenuTrigger>
            <MenuContent align="start">
              <MenuItem onSelect={() => setRange("last")}>{labels.last}</MenuItem>
              <MenuItem onSelect={() => setRange("all")}>{labels.all}</MenuItem>
            </MenuContent>
          </Menu>
          <DiffStat {...totals} />
        </div>
        <div className={css.controls}>
          <IconButton
            size="xs"
            variant="transparent"
            aria-label={t`Refresh`}
            title={t`Refresh`}
            disabled={messages.isFetching}
            onClick={() => void messages.refetch()}
          >
            <RefreshCw size={14} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
          <IconButton
            size="xs"
            variant="transparent"
            aria-label={expandLabel}
            title={expandLabel}
            disabled={!shown.length}
            onClick={() => setExpanded(new Set(allExpanded ? [] : shown.map(({ label }) => label)))}
          >
            {allExpanded ? (
              <ChevronsDownUp size={15} aria-hidden="true" />
            ) : (
              <ChevronsUpDown size={15} aria-hidden="true" />
            )}
          </IconButton>
          <IconButton
            size="xs"
            variant="transparent"
            aria-label={t`Show file tree`}
            title={t`Show file tree`}
            aria-pressed={treeOpen}
            selected={treeOpen}
            disabled={!files.length}
            onClick={() => {
              if (treeOpen) setSearch("");
              setTreeOpen(!treeOpen);
            }}
          >
            <ListTree size={15} strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
        </div>
      </header>
      <div className={css.layout}>
        <div className={css.list}>
          {messages.error ? (
            <p role="alert" className={css.error}>
              {errorMessage(messages.error)}
            </p>
          ) : null}
          {loading && !messages.error ? (
            <p role="status" className={css.notice}>{t`Loading…`}</p>
          ) : !messages.error && !shown.length ? (
            <p className={css.notice}>{needle ? t`No matching files` : t`No file changes in this range.`}</p>
          ) : null}
          <ul>
            {shown.map((file, index) => (
              <ChangeRow
                key={file.label}
                id={rowId(index)}
                file={file}
                expanded={expanded.has(file.label)}
                onToggle={() =>
                  setExpanded((previous) => {
                    const next = new Set(previous);
                    if (next.has(file.label)) next.delete(file.label);
                    else next.add(file.label);
                    return next;
                  })
                }
                onOpen={() =>
                  useRightPanelStore.getState().openFile({
                    path: file.path,
                    projectId,
                    threadId,
                    messageId: file.messageId,
                  })
                }
              />
            ))}
          </ul>
        </div>
        {treeOpen && files.length > 0 && (
          <aside className={css.tree} aria-label={t`Changed files`}>
            <SearchInput
              className="mx-2 mt-2 h-8 shrink-0"
              label={t`Filter changed files`}
              placeholder={t`Filter changed files`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className={cn(filesCss.body, filesCss.fileListTheme)}>
              <SearchResultTree
                root=""
                query={search.trim()}
                current={current}
                entries={shown.map(({ label }) => ({
                  name: label.split("/").at(-1) || label,
                  path: label,
                  relativePath: label.replace(/^\/+/, ""),
                  directory: false,
                }))}
                onOpen={(path) => {
                  const index = shown.findIndex(({ label }) => label === path);
                  if (index < 0) return;
                  setCurrent(path);
                  setExpanded((previous) => new Set(previous).add(path));
                  document.getElementById(rowId(index))?.scrollIntoView({ block: "start" });
                }}
              />
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
