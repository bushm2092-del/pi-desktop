import { ProviderName } from "./provider-name";
import { useLingui } from "@lingui/react/macro";
import type { BuiltinModelProvider } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { ChevronRightIcon } from "@pi-desktop/ui/components/icons";
import { Input, type InputProps } from "@pi-desktop/ui/components/input";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useId, type ReactNode } from "react";

export function ProviderInput(props: InputProps) {
  return <Input spellCheck={false} autoCapitalize="off" {...props} />;
}

export function ExistingKeyInput({ configured, ...props }: { configured: boolean } & InputProps) {
  const { t } = useLingui();
  return (
    <ProviderInput
      {...props}
      type="password"
      name="provider-api-key"
      autoComplete="new-password"
      maxLength={8192}
      placeholder={configured ? "••••••••" : t`Enter API key`}
      aria-label={configured ? t`API key configured. Enter a new key to replace it.` : t`API key`}
    />
  );
}

export function ProviderField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-normal text-secondary">
      {label}
      {children}
    </label>
  );
}

/** 模型行列表：超过一屏高度时在内部滚动，避免撑长整个设置页。 */
export function ProviderModelScroll({ children }: { children: ReactNode }) {
  return <ul className="grid max-h-96 min-w-0 gap-2 overflow-y-auto overscroll-contain pe-1">{children}</ul>;
}

export function ProviderError({ children }: { children: ReactNode }) {
  return <Alert variant="danger">{children}</Alert>;
}

export function ProviderStatus({
  provider,
}: {
  provider: Pick<BuiltinModelProvider, "authSource" | "stored">;
}) {
  const { t } = useLingui();
  const { authSource: source, stored } = provider;
  const labels = {
    stored:
      stored === "oauth" ? t`Signed in` : stored === "api_key" ? t`API key saved` : t`Stored credential`,
    environment: t`Environment credentials`,
    models_json_key: t`Key in models.json`,
    models_json_command: t`Credential command in models.json`,
  };
  const label = source ? labels[source] : t`Not configured`;
  return (
    <span className="inline-flex min-w-0 max-w-[42%] items-center gap-1.5 text-sm text-secondary">
      <span
        aria-hidden="true"
        className={cn(
          "size-2 shrink-0 rounded-full",
          source ? "bg-(--color-text-success)" : "bg-current opacity-50",
        )}
      />
      <span className="min-w-0 wrap-break-word">{label}</span>
    </span>
  );
}

export function ProviderCard({
  providerId,
  title,
  description,
  status,
  open,
  onToggle,
  children,
}: {
  providerId: string;
  title: string;
  description?: string;
  status: Pick<BuiltinModelProvider, "authSource" | "stored">;
  open: boolean;
  onToggle: () => void;
  children?: ReactNode;
}) {
  const contentId = useId();
  return (
    <section className="min-w-0">
      <button
        data-provider-id={providerId}
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={onToggle}
        className={cn(
          "no-drag flex min-h-12 w-full min-w-0 cursor-interaction items-center gap-2 px-3 py-2 text-start focus-visible:bg-secondary-ghost-hover focus-visible:outline-none",
          !open && "hover:bg-secondary-ghost-hover",
        )}
      >
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="truncate text-base font-medium text-emphasis" title={title}>
            <ProviderName id={providerId}>{title}</ProviderName>
          </span>
          {description && <span className="text-xs wrap-break-word text-tertiary">{description}</span>}
        </span>
        <ProviderStatus provider={status} />
        <ChevronRightIcon
          className={cn(
            "size-4 shrink-0 text-tertiary motion-safe:transition-transform",
            open && "rotate-90",
          )}
        />
      </button>
      <div id={contentId} hidden={!open} className="mx-2 mb-2 rounded-lg bg-surface-secondary px-3 py-3.5">
        {open ? children : null}
      </div>
    </section>
  );
}
