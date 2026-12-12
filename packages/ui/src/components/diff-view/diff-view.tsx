import { useLingui } from "@lingui/react/macro";
import { cn } from "../../lib/utils";
import { useCopyToClipboard } from "../../lib/use-copy-to-clipboard";
import { DiffStat } from "../diff-stat/diff-stat";
import { IconButton } from "../icon-button/icon-button";
import { CopiedIcon, CopyIcon } from "../icons/icons";

type DiffLine = { kind: "add" | "del" | "context"; lineNumber: number; text: string } | { kind: "gap" };

interface DiffViewProps {
  fileName: string;
  lines: readonly DiffLine[];
  className?: string;
  showHeader?: boolean;
}

const rowClass = {
  add: "bg-(--color-pi-git-added)/12 shadow-[inset_4px_0_0_var(--color-pi-git-added)]",
  del: "bg-(--color-pi-git-deleted)/12 shadow-[inset_4px_0_0_var(--color-pi-git-deleted)]",
  context: "",
} as const;

/** 内联 diff 卡片：顶部文件名、增删数和复制按钮，下面逐行显示行号和内容，未展示的行用分隔条表示。 */
function DiffView({ fileName, lines, className, showHeader = true }: DiffViewProps) {
  const { t } = useLingui();
  const { copied, copy } = useCopyToClipboard();
  const added = lines.filter((line) => line.kind === "add").length;
  const removed = lines.filter((line) => line.kind === "del").length;
  const copyText = lines
    .filter((line) => line.kind === "add" || line.kind === "context")
    .map((line) => (line.kind === "gap" ? "" : line.text))
    .join("\n");

  return (
    <div className={cn("flex flex-col overflow-hidden rounded-lg border border-default", className)}>
      {showHeader && (
        <div className="flex items-center justify-between gap-2 border-b border-default bg-(--color-background-secondary-ghost-hover)/60 px-2.5 py-0.5 text-sm text-secondary/80">
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate">{fileName}</span>
            <DiffStat added={added} removed={removed} className="text-sm" />
          </div>
          <IconButton
            variant="transparent"
            size="xs"
            radius="full"
            aria-label={copied ? t`Copied` : t`Copy`}
            onClick={() => copy(copyText)}
          >
            {copied ? <CopiedIcon /> : <CopyIcon />}
          </IconButton>
        </div>
      )}
      <div
        className="max-h-96 overflow-auto bg-surface font-mono text-[13px] leading-[26px]"
        role="table"
        aria-label={fileName}
      >
        {lines.map((line, index) =>
          line.kind === "gap" ? (
            <div
              key={index}
              role="separator"
              className="h-3 bg-(--color-background-secondary-ghost-hover)/60"
            />
          ) : (
            <div key={index} role="row" className={cn("flex min-w-max", rowClass[line.kind])}>
              <span
                role="cell"
                className="sticky left-0 w-14 shrink-0 bg-inherit pe-3 text-end text-tertiary tabular-nums select-none"
              >
                {line.lineNumber}
              </span>
              <span role="cell" className="pe-4 whitespace-pre text-default">
                {line.text}
              </span>
            </div>
          ),
        )}
      </div>
    </div>
  );
}

export { DiffView };
export type { DiffLine, DiffViewProps };
