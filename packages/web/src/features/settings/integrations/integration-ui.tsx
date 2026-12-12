import { useLingui } from "@lingui/react/macro";
import type { ReactNode } from "react";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { cn } from "@pi-desktop/ui/lib/utils";

export function RowsSkeleton({ variant }: { variant: "mcp" | "skills" }) {
  const { t } = useLingui();
  return (
    <div
      role="status"
      aria-label={t`Loading`}
      className={cn(
        "animate-pulse motion-reduce:animate-none",
        variant === "mcp" ? "overflow-hidden rounded-2xl bg-surface-secondary" : "flex flex-col gap-2",
      )}
    >
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className={cn(
            "flex items-center gap-3 px-3",
            variant === "mcp"
              ? "h-[52px] border-b border-subtle last:border-b-0"
              : "min-h-[60px] rounded-2xl border border-subtle bg-surface-secondary",
          )}
        >
          {variant === "skills" ? (
            <span className="size-10 shrink-0 rounded-full bg-secondary-ghost-hover" />
          ) : null}
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="h-3 w-28 max-w-[45%] rounded bg-secondary-ghost-hover" />
            <span className="h-2.5 w-48 max-w-[70%] rounded bg-secondary-ghost-hover" />
          </span>
          <span className="h-5 w-8 shrink-0 rounded-full bg-secondary-ghost-hover" />
        </div>
      ))}
    </div>
  );
}

export function PageError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { t } = useLingui();
  return (
    <Alert
      variant="danger"
      action={
        <Button size="xs" variant="outline" onClick={onRetry}>
          {t`Retry`}
        </Button>
      }
    >
      {message}
    </Alert>
  );
}

export function StatusNotice({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "warning";
}) {
  return (
    <p
      role="status"
      className={cn(
        "rounded-xl border border-subtle px-3 py-2 text-sm",
        tone === "warning" ? "text-(--color-text-warning)" : "text-tertiary",
      )}
    >
      {children}
    </p>
  );
}

export function EmptyState({ description, action }: { description: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 py-8">
      <p className="text-sm text-tertiary">{description}</p>
      {action}
    </div>
  );
}

export function NoMatches({ children }: { children: ReactNode }) {
  return <p className="py-12 text-center text-sm text-tertiary">{children}</p>;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="mb-2 text-sm font-medium text-emphasis">{children}</h3>;
}
