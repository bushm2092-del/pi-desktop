import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import type { Thread } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { useUpdateThread } from "../../threads/queries";

export function ArchivedChatRow({ thread, onDelete }: { thread: Thread; onDelete: (thread: Thread) => void }) {
  const { t, i18n } = useLingui();
  const update = useUpdateThread();
  return (
    <div className="border-b border-subtle py-3 last:border-b-0">
      <div className="flex items-center justify-between gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-1 py-0.5 text-sm">
          <div className="truncate font-medium text-default" title={thread.title}>
            {thread.title}
          </div>
          <div className="truncate text-secondary">{new Intl.DateTimeFormat(i18n.locale, { dateStyle: "medium", timeStyle: "short" }).format(thread.updatedAt)}</div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="soft"
            size="sm"
            aria-label={t`Unarchive: ${thread.title}`}
            disabled={update.isPending}
            onClick={() => update.mutate({ id: thread.id, archived: false })}
          >
            {t`Unarchive`}
          </Button>
          <Button variant="soft" color="danger" size="sm" aria-label={t`Delete archived chat: ${thread.title}`} onClick={() => onDelete(thread)}>
            {t`Delete`}
          </Button>
        </div>
      </div>
      {update.error ? (
        <Alert variant="danger" className="mt-2">
          {errorMessage(update.error)}
        </Alert>
      ) : null}
    </div>
  );
}
