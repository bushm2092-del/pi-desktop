import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { cn } from "../../lib/utils";
import { DiffStat } from "../diff-stat/diff-stat";
import { ChevronRightIcon, PencilIcon } from "../icons/icons";

interface FileChange {
  path: string;
  added: number;
  removed: number;
}

interface FileChangesCardProps {
  files: readonly FileChange[];
  onOpen?: (path: string) => void;
  /** 折叠时最多显示的文件数。 */
  collapsedCount?: number;
  className?: string;
}

function splitPath(path: string) {
  const index = path.lastIndexOf("/") + 1;
  return { dir: path.slice(0, index), name: path.slice(index) };
}

/** 一轮回复改动的文件汇总：标题加总增删行数，逐行列出文件，超出时折叠。 */
function FileChangesCard({ files, collapsedCount = 3, className, onOpen }: FileChangesCardProps) {
  const { t } = useLingui();
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? files : files.slice(0, collapsedCount);
  const hidden = files.length - visible.length;
  const added = files.reduce((sum, file) => sum + file.added, 0);
  const removed = files.reduce((sum, file) => sum + file.removed, 0);

  return (
    <div
      className={cn(
        "mb-2 flex max-w-full flex-col overflow-hidden rounded-lg border border-default bg-(--color-surface-elevated-secondary)/50 text-base text-default [--card-padding-x:0.75rem]",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5 px-(--card-padding-x) py-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-(--color-surface-secondary)/90 text-secondary">
          <PencilIcon className="size-5" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-size-chat font-medium text-default">{t`Edited ${plural(files.length, { one: "# file", other: "# files" })}`}</span>
          <DiffStat added={added} removed={removed} className="text-sm text-secondary" />
        </span>
      </div>
      <ul className="flex flex-col border-t border-default" aria-label={t`Changed files`}>
        {visible.map((file) => {
          const { dir, name } = splitPath(file.path);
          return (
            <li
              key={file.path}
              title={file.path}
              className="flex h-9 items-center gap-2 bg-surface/70 px-(--card-padding-x) text-size-chat hover:bg-(--color-background-secondary-ghost-hover)/60"
            >
              {onOpen ? <button type="button" className="min-w-0 flex-1 truncate text-start hover:underline"
                onClick={() => onOpen(file.path)}>{file.path}</button> : <span className="flex min-w-0 flex-1 items-center">
                <span className="min-w-0 truncate text-secondary">{dir}</span>
                <span className="max-w-full shrink-0 truncate text-default">{name}</span>
              </span>}
              <DiffStat added={file.added} removed={file.removed} className="text-sm" />
            </li>
          );
        })}
      </ul>
      {hidden > 0 || (expanded && files.length > collapsedCount) ? (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
          className="flex h-9 w-full cursor-interaction items-center gap-2 px-(--card-padding-x) text-start text-size-chat text-default hover:bg-(--color-background-secondary-ghost-hover)/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
        >
          <span className="truncate">{expanded ? t`Show less` : t`Show ${plural(hidden, { one: "# more file", other: "# more files" })}`}</span>
          <ChevronRightIcon
            className={cn("shrink-0 text-tertiary transition-transform", expanded ? "-rotate-90" : "rotate-90")}
          />
        </button>
      ) : null}
    </div>
  );
}

export { FileChangesCard };
export type { FileChange, FileChangesCardProps };
