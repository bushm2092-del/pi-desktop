import * as React from "react";
import { Slot } from "radix-ui";
import { cn } from "../../lib/utils";

const baseClass =
  "no-drag cursor-interaction flex items-center whitespace-nowrap rounded-full border border-transparent py-0 text-sm leading-[18px] text-tertiary select-none " +
  "focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 " +
  "not-disabled:not-aria-disabled:hover:bg-secondary-ghost-hover data-[state=open]:bg-secondary-ghost-hover " +
  "disabled:cursor-default disabled:opacity-40 aria-disabled:cursor-default aria-disabled:opacity-40";

const variantClass = {
  control: "h-token-button-composer justify-center px-2",
  icon: "h-token-button-composer aspect-square shrink-0 justify-center px-0! text-(length:--text-button-composer,var(--text-sm)) leading-(--line-height-button-composer,18px)",
  "icon-sm": "h-token-button-composer-sm aspect-square shrink-0 justify-center px-1.5!",
} as const;

export interface ComposerButtonProps extends React.ComponentProps<"button"> {
  /** 将按钮属性合并到唯一子元素上。 */
  asChild?: boolean;
  variant?: keyof typeof variantClass;
}

/**
 * Composer 工具栏按钮。
 *
 * 只覆盖当前界面使用的三种形态：文字控件、标准图标和小图标。
 */
function ComposerButton({
  asChild = false,
  variant = "control",
  className,
  type = "button",
  ...props
}: ComposerButtonProps) {
  if (asChild) {
    return <Slot.Root className={cn(baseClass, variantClass[variant], className)} {...props} />;
  }

  return <button type={type} className={cn(baseClass, variantClass[variant], className)} {...props} />;
}

export { ComposerButton };
