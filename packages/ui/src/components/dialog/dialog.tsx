import { useLingui } from "@lingui/react/macro";
import type { ComponentProps, ReactNode } from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { cn } from "../../lib/utils";
import { IconButton } from "../icon-button/icon-button";
import { CloseIcon } from "../icons/icons";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogTitle = DialogPrimitive.Title;
const DialogDescription = DialogPrimitive.Description;
const DialogClose = DialogPrimitive.Close;

interface DialogContentProps extends ComponentProps<typeof DialogPrimitive.Content> {
  /** 遮罩额外类名，设置弹窗用它叠加模糊背景。 */
  overlayClassName?: string;
}

/** 居中弹窗：遮罩加内容容器。尺寸由调用方通过 `className` 指定。 */
function DialogContent({ className, overlayClassName, children, ...props }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        className={cn("fixed inset-0 z-50 bg-(--color-dialog-overlay)", overlayClassName)}
      />
      <DialogPrimitive.Content
        className={cn(
          "fixed top-1/2 left-1/2 z-50 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-3xl bg-surface text-default shadow-2xl outline-none",
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/** 右上角关闭按钮，放在 `DialogContent` 内。 */
function DialogCloseButton({ className, ...props }: Partial<ComponentProps<typeof IconButton>>) {
  const { t } = useLingui();
  return (
    <DialogPrimitive.Close asChild>
      <IconButton
        variant="transparent"
        size="xs"
        radius="full"
        aria-label={t`Close`}
        className={cn("absolute end-4 top-4 z-10", className)}
        {...props}
      >
        <CloseIcon />
      </IconButton>
    </DialogPrimitive.Close>
  );
}

/** 弹窗内容区：统一内边距和区块间距。 */
function DialogBody({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-3 p-5", className)} {...props} />;
}

interface DialogHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  className?: string;
}

/** 标题加可选描述，自动关联 `aria-labelledby` 和 `aria-describedby`。 */
function DialogHeader({ title, description, className }: DialogHeaderProps) {
  return (
    <div className={cn("flex flex-col gap-1 pe-8", className)}>
      <DialogTitle className="heading-dialog font-semibold text-emphasis">{title}</DialogTitle>
      {description ? (
        <DialogDescription className="text-sm text-tertiary">{description}</DialogDescription>
      ) : null}
    </div>
  );
}

interface DialogFooterProps extends ComponentProps<"div"> {
  /** 左侧区域，通常放危险操作。 */
  start?: ReactNode;
}

/** 底部操作区：`start` 靠左，`children`（取消、确认）靠右。 */
function DialogFooter({ start, className, children, ...props }: DialogFooterProps) {
  return (
    <div className={cn("flex items-center justify-between gap-3 pt-2", className)} {...props}>
      <div className="flex items-center gap-3">{start}</div>
      <div className="flex flex-wrap items-center justify-end gap-3">{children}</div>
    </div>
  );
}

export {
  Dialog,
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
};
