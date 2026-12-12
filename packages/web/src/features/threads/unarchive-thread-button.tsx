import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import type { Thread } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useUpdateThread } from "./queries";

export function UnarchiveThreadButton({
  thread,
  className,
  onRestored,
}: {
  thread: Pick<Thread, "id" | "title">;
  className?: string;
  onRestored?: () => void;
}) {
  const { t } = useLingui();
  const update = useUpdateThread();
  return (
    <div className="flex max-w-[min(12rem,40vw)] shrink-0 flex-col items-end">
      <Button
        className={cn("h-8 whitespace-nowrap px-3", className)}
        aria-label={t`Unarchive: ${thread.title}`}
        disabled={update.isPending}
        onClick={() => update.mutate({ id: thread.id, archived: false }, { onSuccess: onRestored })}
      >
        {t`Unarchive`}
      </Button>
      {update.error ? (
        <p role="alert" className="break-words text-end text-sm text-(--color-text-danger)">
          {errorMessage(update.error)}
        </p>
      ) : null}
    </div>
  );
}
