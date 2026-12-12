import { useLingui } from "@lingui/react/macro";
import { cn } from "../../lib/utils";
import { useCopyToClipboard } from "../../lib/use-copy-to-clipboard";
import { IconButton } from "../icon-button/icon-button";
import { CopiedIcon, CopyIcon } from "../icons/icons";

interface ShellBlockProps {
  command?: string;
  output?: string;
  className?: string;
}

/** 命令行展开后的 Shell 块：标题、`$ 命令`（悬停出现复制按钮）和输出。 */
function ShellBlock({ command, output, className }: ShellBlockProps) {
  const { t } = useLingui();
  const { copied, copy } = useCopyToClipboard();
  const outputCopy = useCopyToClipboard();
  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-lg border border-(--color-border-strong) bg-(--color-background-secondary-soft-alpha,var(--color-background-secondary-ghost-hover))",
        className,
      )}
    >
      <div className="px-2 py-1 font-sans text-sm text-secondary select-none">{t`Shell`}</div>
      <div className="flex flex-col gap-2 px-2 pt-1 pb-2">
        {command ? (
          <div className="group/command relative pe-6">
            <div className="font-mono text-sm break-words whitespace-pre-wrap text-secondary">
              <span className="me-[1ch] text-tertiary">$</span>
              <code>{command}</code>
            </div>
            <IconButton
              variant="transparent"
              size="xs"
              radius="full"
              aria-label={copied ? t`Command copied` : t`Copy command`}
              className="absolute top-0 right-0 opacity-0 transition-opacity group-hover/command:opacity-100 focus-visible:opacity-100"
              onClick={() => copy(command)}
            >
              {copied ? <CopiedIcon /> : <CopyIcon />}
            </IconButton>
          </div>
        ) : (
          <p className="text-sm text-tertiary">{t`No command details`}</p>
        )}
        {output ? (
          <div className="group/output relative pe-6">
            <pre
              aria-label={t`Command output`}
              tabIndex={0}
              className="max-h-80 overflow-auto font-mono text-sm break-words whitespace-pre-wrap text-secondary"
            >
              {output}
            </pre>
            <IconButton
              variant="transparent"
              size="xs"
              radius="full"
              aria-label={outputCopy.copied ? t`Output copied` : t`Copy output`}
              className="absolute top-0 right-0 opacity-0 transition-opacity group-hover/output:opacity-100 focus-visible:opacity-100"
              onClick={() => outputCopy.copy(output)}
            >
              {outputCopy.copied ? <CopiedIcon /> : <CopyIcon />}
            </IconButton>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export { ShellBlock };
export type { ShellBlockProps };
