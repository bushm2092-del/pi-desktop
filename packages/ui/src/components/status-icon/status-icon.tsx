import type { ReactElement, SVGProps } from "react";
import { cn } from "../../lib/utils";
import { CheckCircleIcon, ErrorCircleIcon, InfoCircleIcon, WarningTriangleIcon } from "../icons/icons";

type StatusVariant = "info" | "success" | "warning" | "danger";

const statusIcons = {
  info: InfoCircleIcon,
  success: CheckCircleIcon,
  warning: WarningTriangleIcon,
  danger: ErrorCircleIcon,
} satisfies Record<StatusVariant, (props: SVGProps<SVGSVGElement>) => ReactElement>;

const statusTextClassNames: Record<StatusVariant, string> = {
  info: "text-(--color-text-info)",
  success: "text-(--color-text-success)",
  warning: "text-(--color-text-warning)",
  danger: "text-(--color-text-danger)",
};

/** 状态语义图标：形状和颜色随 `variant` 变化，Alert 与 Toast 共用。 */
function StatusIcon({ variant, className, ...props }: SVGProps<SVGSVGElement> & { variant: StatusVariant }) {
  const Icon = statusIcons[variant];
  return <Icon className={cn("shrink-0", statusTextClassNames[variant], className)} {...props} />;
}

export { StatusIcon, statusTextClassNames };
export type { StatusVariant };
