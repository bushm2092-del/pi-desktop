import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";

export function ConversationPlaceholder({ error, onRetry }: { error: Error | null; onRetry: () => void }) {
  const { t } = useLingui();

  return (
    <div className="min-h-0 flex-1 overflow-hidden pb-(--thread-composer-overlap)">
      <div className="mx-auto w-full max-w-(--thread-content-max-width) px-(--thread-body-inline-padding,var(--padding-toolbar)) pt-6">
        {error ? (
          <Alert
            variant="danger"
            action={
              <Button size="xs" variant="outline" onClick={onRetry}>
                {t`Retry`}
              </Button>
            }
          >
            {errorMessage(error)}
          </Alert>
        ) : (
          <div
            role="status"
            aria-label={t`Loading…`}
            className="flex animate-pulse flex-col gap-12 [animation-duration:1.4s] motion-reduce:animate-none [@media(prefers-reduced-motion:reduce)]:animate-none"
          >
            {[false, true].map((short, index) => (
              <div key={index} aria-hidden="true" className="flex flex-col gap-8">
                <div
                  className={`self-end rounded-2xl bg-(--color-background-user-message) py-5 ${short ? "w-1/4" : "w-2/5"}`}
                />
                <div className="flex flex-col gap-3">
                  <div className="h-3 w-full rounded-full bg-border" />
                  {!short && <div className="h-3 w-5/6 rounded-full bg-border" />}
                  <div className="h-3 w-3/5 rounded-full bg-border" />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
