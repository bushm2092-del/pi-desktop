import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { ChevronRightIcon } from "@pi-desktop/ui/components/icons";
import { Tooltip } from "@pi-desktop/ui/components/tooltip";

export interface HistoryToggle {
  source: string;
  entryId: string;
  expanded: boolean;
  toggle: () => void;
}

export function SideChatHeader({ source, expanded, toggle }: HistoryToggle) {
  const { t } = useLingui();
  return (
    <div className="flex items-center gap-2" data-history-divider="">
      <span className="h-px flex-1 bg-border" />
      <Tooltip content={t`History from ${source}`} className="wrap-anywhere">
        <Button size="xs" radius="full" suppressActiveStyle aria-expanded={expanded} onClick={toggle}
          className="gap-1 text-xs font-normal text-secondary">
          {expanded ? t`Hide inherited context` : t`View inherited context`}
          <ChevronRightIcon className={expanded ? "-rotate-90" : "rotate-90"} />
        </Button>
      </Tooltip>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}
