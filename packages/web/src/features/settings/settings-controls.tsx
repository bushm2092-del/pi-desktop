import type { ReactNode } from "react";
import { cn } from "@pi-desktop/ui/lib/utils";
import "./settings-tokens.css";

export function SettingRows({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-default bg-surface">{children}</div>;
}

/** 带小标题的一组设置行。 */
export function SettingSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {title ? <h3 className="text-base font-medium text-default">{title}</h3> : null}
      <SettingRows>{children}</SettingRows>
    </section>
  );
}

/** 设置页中的一行：左侧说明，右侧控件。 */
export function SettingRow({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** 标题左侧图标。 */
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-subtle px-4 py-3 last:border-b-0">
      <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-3">
        {icon ? <span className="flex shrink-0 text-secondary">{icon}</span> : null}
        <div className="min-w-0">
          <div className="text-sm font-medium text-default">{title}</div>
          {description ? <div className="mt-0.5 text-sm leading-5 text-tertiary">{description}</div> : null}
        </div>
      </div>
      <div className="flex min-w-0 max-w-full shrink-0 items-center justify-end gap-2">{children}</div>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
  size = "default",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  size?: "default" | "compact";
}) {
  const compact = size === "compact";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative cursor-interaction rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-default disabled:opacity-50 motion-reduce:transition-none",
        compact ? "h-5 w-8" : "h-5 w-9",
        checked ? "bg-composer-primary" : "bg-(--switch-track-color)",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 size-4 rounded-full bg-(--switch-thumb-color) shadow-sm transition-transform motion-reduce:transition-none",
          checked && (compact ? "translate-x-3" : "translate-x-4"),
        )}
      />
    </button>
  );
}
