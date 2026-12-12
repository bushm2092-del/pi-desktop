import { useLingui } from "@lingui/react";
import { cn } from "../../lib/utils";

interface DiffStatProps {
  added: number;
  removed: number;
  className?: string;
}

/** 增删行数：绿色加号数字加红色减号数字。 */
function DiffStat({ added, removed, className }: DiffStatProps) {
  const { i18n } = useLingui();
  const number = new Intl.NumberFormat(i18n.locale);
  return (
    <span
      data-diff-stat
      className={cn("inline-flex items-center gap-1 leading-none tabular-nums tracking-tight", className)}
    >
      <span className="text-(--color-pi-git-added)">+{number.format(added)}</span>
      <span className="text-(--color-pi-git-deleted)">-{number.format(removed)}</span>
    </span>
  );
}

export { DiffStat };
export type { DiffStatProps };
