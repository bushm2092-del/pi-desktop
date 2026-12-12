import { DisclosureCollapsedIcon, DisclosureIcon } from "@/components/icons";
import type { ReactNode } from "react";

export function SectionTitle({
  title,
  expanded,
  onToggle,
  actions,
}: {
  title: string;
  expanded: boolean;
  onToggle: () => void;
  actions?: ReactNode;
}) {
  return (
    <div className="group/nav-section-title flex min-h-[var(--height-token-row)] items-center justify-between gap-2 ps-[var(--padding-row-cell-x,var(--padding-row-x))] pe-1.5">
      <div className="min-w-0 flex-1 text-base font-medium text-tertiary">
        <div className="flex min-w-0 flex-1">
          <button
            role="button"
            tabIndex={0}
            aria-disabled="false"
            type="button"
            className="group/section-toggle -ms-1 flex min-w-0 flex-1 items-center gap-1 rounded-md py-0.5 ps-1 pe-1 text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring cursor-interaction"
            aria-expanded={expanded}
            onClick={onToggle}
          >
            <span className="min-w-0 truncate">{title}</span>
            {expanded ? <DisclosureIcon /> : <DisclosureCollapsedIcon />}
          </button>
        </div>
      </div>
      {actions}
    </div>
  );
}
