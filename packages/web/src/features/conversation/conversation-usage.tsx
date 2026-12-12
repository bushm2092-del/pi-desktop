import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { type QueryClient, useQuery } from "@tanstack/react-query";
import { ComposerButton } from "@pi-desktop/ui/components/composer-button";
import { menuSurfaceClass } from "@pi-desktop/ui/components/menu";
import { Popover, PopoverContent, PopoverTrigger } from "@pi-desktop/ui/components/popover";
import { Tooltip } from "@pi-desktop/ui/components/tooltip";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useState } from "react";
import { useRpc } from "../rpc/rpc-provider";
import { UsageDetails } from "./usage-details";

const usageKey = (threadId: string) => ["thread-usage", threadId] as const;
const compactNumber = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

export async function refreshUsage(cache: QueryClient, threadId: string) {
  const queryKey = usageKey(threadId);
  // Invalidation alone can reuse a pending first snapshot taken before chat.finished.
  await cache.cancelQueries({ queryKey });
  await cache.invalidateQueries({ queryKey });
}

function useConversationUsage(threadId: string) {
  const rpc = useRpc();
  return useQuery({
    queryKey: usageKey(threadId),
    queryFn: () => rpc.request("threads.usage", { threadId }),
  });
}

export function SessionStats({ threadId }: { threadId: string }) {
  const { t } = useLingui();
  const usage = useConversationUsage(threadId);
  return usage.data ? (
    <UsageDetails {...usage.data} />
  ) : (
    <p role="status">{usage.error ? errorMessage(usage.error) : t`Loading…`}</p>
  );
}

export function ContextUsage({ threadId }: { threadId: string }) {
  const { t, i18n } = useLingui();
  const [expanded, setExpanded] = useState(false);
  const { data } = useConversationUsage(threadId);
  if (data?.contextTokens == null || !data.contextWindow) return null;

  const { contextTokens, contextWindow } = data;
  const ratio = contextTokens / contextWindow;
  const warning = ratio >= 0.85;
  const percent = new Intl.NumberFormat(i18n.locale, { style: "percent", maximumFractionDigits: 1 }).format(
    ratio,
  );
  const number = new Intl.NumberFormat(i18n.locale);
  const label = t`Context usage`;
  const details = (
    <div className="flex flex-col gap-1 p-2 text-xs font-normal tabular-nums">
      <div className="flex justify-between gap-4 font-medium">
        <span>{label}</span>
        <span>{percent}</span>
      </div>
      <div className="my-1 h-1 overflow-hidden rounded-full bg-border">
        <div
          className={cn("h-full bg-current", warning ? "text-(--color-text-caution-soft)" : "text-secondary")}
          style={{ width: `${Math.min(ratio, 1) * 100}%` }}
        />
      </div>
      <div className="flex justify-between gap-4">
        <span>{t`Used / limit`}</span>
        <span>
          {number.format(contextTokens)} / {number.format(contextWindow)}
        </span>
      </div>
      <div className="flex justify-between gap-4">
        <span>{t`Remaining`}</span>
        <span>{number.format(Math.max(0, contextWindow - contextTokens))}</span>
      </div>
    </div>
  );

  return (
    <Popover open={expanded} onOpenChange={setExpanded}>
      <Tooltip
        content={details}
        side="top"
        align="start"
        className={cn(menuSurfaceClass, expanded && "hidden")}
      >
        <PopoverTrigger asChild>
          <ComposerButton
            aria-label={`${label} ${percent}`}
            variant={warning || expanded ? "control" : "icon"}
            className={cn("gap-1.5 text-xs tabular-nums", warning && "text-(--color-text-caution-soft)")}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="size-4 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="8" cy="8" r="6" opacity="0.25" />
              {ratio > 0 && (
                <circle
                  cx="8"
                  cy="8"
                  r="6"
                  pathLength="100"
                  strokeDasharray={`${Math.min(ratio, 1) * 100} 100`}
                  strokeLinecap="round"
                  transform="rotate(-90 8 8)"
                />
              )}
            </svg>
            {(warning || expanded) && <span>{percent}</span>}
            {expanded && (
              <span className="hidden @min-[24rem]:inline">
                · {compactNumber.format(contextTokens)} / {compactNumber.format(contextWindow)}
              </span>
            )}
          </ComposerButton>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent
        side="top"
        align="start"
        aria-label={label}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        {details}
      </PopoverContent>
    </Popover>
  );
}
