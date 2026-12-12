import { useLingui } from "@lingui/react/macro";
import type { ComponentProps, ReactNode } from "react";
import { controlRadiusClassName, type ControlRadius } from "../../lib/control";
import { cn } from "../../lib/utils";
import { IconButton } from "../icon-button/icon-button";
import { CloseIcon } from "../icons/icons";

/** 带边框的列表容器，行之间用分隔线隔开。 */
function ListField({ className, radius, ...props }: ComponentProps<"div"> & { radius?: ControlRadius }) {
  return (
    <div
      className={cn(
        "max-h-90 divide-y divide-(--color-border) overflow-y-auto border border-default",
        controlRadiusClassName(radius),
        className,
      )}
      {...props}
    />
  );
}

interface ListFieldItemProps extends Omit<ComponentProps<"div">, "children"> {
  icon?: ReactNode;
  children: ReactNode;
  /** 传入后在行尾显示移除按钮。 */
  onRemove?: () => void;
  removeLabel?: string;
}

function ListFieldItem({ icon, children, onRemove, removeLabel, className, ...props }: ListFieldItemProps) {
  const { t } = useLingui();
  return (
    <div className={cn("flex h-10 min-w-0 items-center gap-2 px-3 text-sm text-default", className)} {...props}>
      {icon ? <span className="flex shrink-0 text-secondary">{icon}</span> : null}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {onRemove ? (
        <IconButton
          variant="transparent"
          size="xs"
          aria-label={removeLabel ?? t`Remove`}
          onClick={onRemove}
        >
          <CloseIcon />
        </IconButton>
      ) : null}
    </div>
  );
}

/** 列表末尾的整行操作，例如“添加文件夹”。 */
function ListFieldAction({ icon, children, className, ...props }: ComponentProps<"button"> & { icon?: ReactNode }) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-10 w-full cursor-interaction items-center gap-2 px-3 text-sm text-default hover:bg-secondary-ghost-hover focus-visible:bg-secondary-ghost-hover focus-visible:outline-none disabled:cursor-default disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {icon ? <span className="flex shrink-0 text-secondary">{icon}</span> : null}
      {children}
    </button>
  );
}

export { ListField, ListFieldAction, ListFieldItem };
