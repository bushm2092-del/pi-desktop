import { useLingui } from "@lingui/react/macro";
import type { MethodResult } from "@pi-desktop/protocol";
import { cn } from "@pi-desktop/ui/lib/utils";
import { Fragment } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useProjectFiles, type ProjectFilesScope } from "../../files/project-file-search";
import { FileEntryIcon } from "./file-entry-icon";
import { matchRanges } from "./dsh/match-ranges";
import css from "./dsh/FileTree.module.css";

type Entry = MethodResult<"files.list">[number];

// DSH uses numeric, case-insensitive ordering and keeps directories first.
const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function sortFileEntries(entries: readonly Entry[]) {
  return entries.toSorted(
    (left, right) =>
      Number(right.directory) - Number(left.directory) || byName.compare(left.name, right.name),
  );
}

function FileName({ name, highlight }: { name: string; highlight: string }) {
  let at = 0;
  const parts = matchRanges(name, highlight).map(([start, end]) => {
    const previous = at;
    at = end;
    return (
      <Fragment key={start}>
        {name.slice(previous, start)}
        <mark className={css.match}>{name.slice(start, end)}</mark>
      </Fragment>
    );
  });
  return (
    <span className={css.name} dir="auto">
      {parts}
      {name.slice(at)}
    </span>
  );
}

export function FileRow({
  entry,
  expanded,
  current,
  highlight = "",
  onClick,
}: {
  entry: Entry;
  expanded?: boolean;
  current?: boolean;
  highlight?: string;
  onClick: () => void;
}) {
  return (
    <div className={cn(css.row, current && css.current)}>
      <button
        type="button"
        title={entry.path}
        aria-current={current || undefined}
        aria-expanded={expanded}
        onClick={onClick}
        className={cn(
          css.action,
          entry.name.startsWith(".") && css.hidden,
          "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
        )}
      >
        <FileEntryIcon name={entry.name} directory={entry.directory} expanded={expanded} />
        <FileName name={entry.name} highlight={highlight} />
      </button>
    </div>
  );
}

interface FileTreeProps {
  scope: ProjectFilesScope;
  path: string;
  active: boolean;
  expanded: ReadonlySet<string>;
  current?: string;
  showHidden: boolean;
  onToggle: (path: string) => void;
  onOpen: (path: string) => void;
}

export function FileTree(props: FileTreeProps) {
  const { scope, path, active, expanded, current, showHidden, onToggle, onOpen } = props;
  const { t } = useLingui();
  const files = useProjectFiles(scope, path, active);
  const entries = sortFileEntries(
    files.data?.filter(({ name }) => showHidden || !name.startsWith(".")) ?? [],
  );

  return (
    <ul className={css.level}>
      {files.error ? (
        <li role="alert" className={css.note}>
          {errorMessage(files.error)}
        </li>
      ) : null}
      {!files.error && !entries.length ? (
        <li role="status" className={css.note}>
          {files.isPending ? t`Loading…` : t`No available files in this directory`}
        </li>
      ) : null}
      {entries.map((entry) => {
        const open = entry.directory && expanded.has(entry.path);
        return (
          <li key={entry.path} className={css.item} data-files-entry={entry.directory ? "directory" : "file"}>
            <FileRow
              entry={entry}
              expanded={entry.directory ? open : undefined}
              current={current === entry.path}
              onClick={() => (entry.directory ? onToggle(entry.path) : onOpen(entry.path))}
            />
            {open ? <FileTree {...props} path={entry.path} /> : null}
          </li>
        );
      })}
    </ul>
  );
}
