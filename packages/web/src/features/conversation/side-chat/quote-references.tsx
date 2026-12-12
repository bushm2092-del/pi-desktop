import { useLingui } from "@lingui/react/macro";
import type { ConversationQuote } from "@pi-desktop/protocol";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { CloseIcon, SessionTreeIcon } from "@pi-desktop/ui/components/icons";

export function QuoteReferences({
  quotes,
  onRemove,
}: {
  quotes: readonly ConversationQuote[];
  onRemove?: (quote: ConversationQuote) => void;
}) {
  const { t } = useLingui();
  if (!quotes.length) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1" aria-label={t`Conversation references`}>
      {quotes.map((quote, index) => (
        <div key={index} className="flex min-w-0 items-center gap-2 rounded-lg border border-default bg-surface px-2 py-1 text-sm">
          <SessionTreeIcon className="shrink-0 text-tertiary" />
          <div className="min-w-0 flex-1" title={quote.text}>
            <div className="truncate font-medium">{quote.title}</div>
            <div className="truncate text-secondary">{quote.text}</div>
          </div>
          {onRemove && (
            <IconButton size="xs" aria-label={t`Remove conversation reference`} onClick={() => onRemove(quote)}>
              <CloseIcon />
            </IconButton>
          )}
        </div>
      ))}
    </div>
  );
}
