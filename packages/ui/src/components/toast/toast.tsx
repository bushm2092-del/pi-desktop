import type { CSSProperties } from "react";
import { Toaster as SonnerToaster, toast, type ToasterProps } from "sonner";
import { CloseIcon } from "../icons/icons";
import { StatusIcon } from "../status-icon/status-icon";

const classNames: ToasterProps["toastOptions"] = {
  unstyled: true,
  classNames: {
    toast:
      "no-drag pointer-events-auto flex w-(--width) items-start gap-2.5 rounded-2xl bg-(--color-surface-elevated-secondary) px-3 py-2.5 text-sm text-default shadow-(--shadow-dropdown-overlay) ring-(--color-border-overlay) ring-(length:--dropdown-overlay-ring-width)",
    icon: "flex h-5 shrink-0 items-center",
    content: "flex min-w-0 flex-1 flex-col gap-0.5 py-px",
    title: "font-medium text-emphasis",
    description: "text-secondary",
    actionButton:
      "cursor-interaction h-6 shrink-0 self-center rounded-lg bg-(--color-background-secondary-ghost-hover) px-2 text-xs font-medium text-emphasis hover:bg-(--color-background-secondary-ghost-active)",
    cancelButton:
      "cursor-interaction h-6 shrink-0 self-center rounded-lg px-2 text-xs font-medium text-secondary hover:bg-(--color-background-secondary-ghost-hover)",
    closeButton:
      "cursor-interaction absolute end-2 top-2 flex size-5 items-center justify-center rounded-full text-tertiary hover:bg-(--color-background-secondary-ghost-hover)",
  },
};

/** 全局通知容器：在应用根部挂载一次，之后用 `toast` 触发。 */
function Toaster(props: ToasterProps) {
  return (
    <SonnerToaster
      position="top-right"
      offset={{ top: 56, right: 24 }}
      mobileOffset={{ top: 56, right: 12, left: 12 }}
      visibleToasts={3}
      gap={8}
      style={{ "--width": "20rem" } as CSSProperties}
      toastOptions={classNames}
      icons={{
        info: <StatusIcon variant="info" />,
        success: <StatusIcon variant="success" />,
        warning: <StatusIcon variant="warning" />,
        error: <StatusIcon variant="danger" />,
        close: <CloseIcon width={12} height={12} />,
      }}
      {...props}
    />
  );
}

export { Toaster, toast };
