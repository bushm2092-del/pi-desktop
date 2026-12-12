import { useLingui } from "@lingui/react/macro";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/utils";
import { IconButton } from "../icon-button/icon-button";
import { CloseIcon } from "../icons/icons";
import { StatusIcon, type StatusVariant } from "../status-icon/status-icon";

type AlertVariant = "default" | StatusVariant;

const variantClassNames: Record<AlertVariant, string> = {
  default: "border-default bg-surface-secondary",
  info: "border-transparent bg-(--color-background-info-soft-alpha)",
  success: "border-transparent bg-(--color-background-success-soft-alpha)",
  warning: "border-transparent bg-(--color-background-warning-soft-alpha)",
  danger: "border-transparent bg-(--color-background-danger-soft-alpha)",
};

interface AlertProps extends Omit<ComponentProps<"div">, "title"> {
  variant?: AlertVariant;
  title?: ReactNode;
  /** 自定义图标；传 `null` 隐藏。默认按 `variant` 显示状态图标。 */
  icon?: ReactNode;
  /** 右侧操作区，例如一个重试按钮。 */
  action?: ReactNode;
  /** 传入后显示关闭按钮。 */
  onDismiss?: () => void;
}

/** 行内提示条：向用户说明状态或问题。警告和错误会作为 `alert` 立即播报，其余为 `status`。 */
function Alert({
  variant = "default",
  title,
  icon,
  action,
  onDismiss,
  className,
  children,
  role,
  ...props
}: AlertProps) {
  const { t } = useLingui();
  const resolvedIcon =
    icon === undefined ? variant === "default" ? null : <StatusIcon variant={variant} /> : icon;
  const urgent = variant === "warning" || variant === "danger";
  return (
    <div
      role={role ?? (urgent ? "alert" : "status")}
      data-variant={variant}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm text-default",
        variantClassNames[variant],
        className,
      )}
      {...props}
    >
      {resolvedIcon ? <span className="flex h-5 shrink-0 items-center">{resolvedIcon}</span> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 py-px">
        {title ? <p className="font-medium text-emphasis">{title}</p> : null}
        {children ? <div className="text-secondary">{children}</div> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
      {onDismiss ? (
        <IconButton
          variant="transparent"
          size="2xs"
          radius="full"
          aria-label={t`Close`}
          className="-me-1 shrink-0"
          onClick={onDismiss}
        >
          <CloseIcon />
        </IconButton>
      ) : null}
    </div>
  );
}

export { Alert };
export type { AlertProps, AlertVariant };
