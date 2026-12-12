import type { ComponentProps, ReactNode } from "react";

export function LauncherCard({ icon, children, ...props }: ComponentProps<"button"> & { icon: ReactNode }) {
  return (
    <button type="button" className="right-panel-launcher-card" {...props}>
      <div className="right-panel-launcher-card-content">
        <span className="right-panel-launcher-card-icon">{icon}</span>
        <span className="right-panel-launcher-card-label">{children}</span>
      </div>
    </button>
  );
}
