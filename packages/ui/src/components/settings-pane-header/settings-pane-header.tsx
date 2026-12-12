import type { ReactNode } from "react";

export function SettingsPaneHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <header className="flex min-w-0 items-center justify-between gap-4">
      <h2 className="min-w-0 truncate text-base font-medium text-secondary" title={title}>
        {title}
      </h2>
      {actions}
    </header>
  );
}
