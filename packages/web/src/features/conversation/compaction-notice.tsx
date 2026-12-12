import { useLingui } from "@lingui/react/macro";
import type { CompactionPoint, Message } from "@pi-desktop/protocol";
import { InlineNotice } from "@pi-desktop/ui/components/inline-notice";
import { cn } from "@pi-desktop/ui/lib/utils";
import { formatMessageTime } from "./format-time";
import { CompactionIcon } from "./tool-icons";

/** 上下文压缩是消息流里的独立状态行，不属于某一条助手回复。 */
export function CompactionNotice({
  compaction,
  point,
  className,
}: {
  compaction: NonNullable<Message["compaction"]>;
  point?: CompactionPoint;
  className?: string;
}) {
  const { t, i18n } = useLingui();
  const tokens =
    point?.tokensBefore === undefined
      ? undefined
      : new Intl.NumberFormat(i18n.locale).format(point.tokensBefore);

  return (
    <div data-conversation-role="compaction" className={cn("min-w-0", className)}>
      <InlineNotice icon={<CompactionIcon />} className="text-[14px]/[21px]">
        {point
          ? t`Context compacted`
          : compaction === "done"
            ? t`Context was automatically compacted`
            : t`Compaction was interrupted`}
        {tokens === undefined ? null : (
          <span className="ms-2 text-xs text-tertiary">{t`${tokens} tokens before compaction`}</span>
        )}
        {point?.createdAt === undefined ? null : (
          <time className="ms-2 text-xs text-tertiary" dateTime={new Date(point.createdAt).toISOString()}>
            {formatMessageTime(point.createdAt, i18n)}
          </time>
        )}
      </InlineNotice>
    </div>
  );
}
