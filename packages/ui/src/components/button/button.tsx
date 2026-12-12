import * as React from "react";
import { Slot } from "radix-ui";
import { cn } from "../../lib/utils";
import type { ControlRadius, ControlSize } from "../../lib/control";
import "./button-tokens.css";
import styles from "./button.module.css";

export type ButtonVariant = "ghost" | "transparent" | "outline" | "solid" | "soft";
export type ButtonColor =
  "secondary" | "primary" | "danger" | "success" | "warning" | "caution" | "info" | "discovery";
export type ButtonSize = ControlSize;
export type ButtonIconSize = "sm" | "lg";

export interface ButtonProps extends Omit<React.ComponentProps<"button">, "color"> {
  /** 将样式和行为合并到唯一子元素上。 */
  asChild?: boolean;
  variant?: ButtonVariant;
  color?: ButtonColor;
  size?: ButtonSize;
  /** 图标尺寸，不传则跟随 size。 */
  iconSize?: ButtonIconSize;
  /** 正方形按钮（仅图标）。 */
  uniform?: boolean;
  /** 圆角；不传则使用主题默认圆角。 */
  radius?: ControlRadius;
  selected?: boolean;
  /** 在文字与图标之间做光学对齐。 */
  opticallyAlign?: "start" | "end";
  /** 按下时不显示缩放反馈。 */
  suppressActiveStyle?: boolean;
}

/** 布尔属性在样式里以空字符串属性出现。 */
const flag = (on?: boolean) => (on ? "" : undefined);

function Button({
  className,
  asChild = false,
  variant = "ghost",
  color = "secondary",
  size = "md",
  iconSize,
  uniform,
  radius,
  selected,
  opticallyAlign,
  suppressActiveStyle,
  type = "button",
  disabled,
  children,
  ...props
}: ButtonProps) {
  const dataProps = {
    "data-slot": "button",
    "data-color": color,
    "data-variant": variant,
    "data-size": size,
    "data-icon-size": iconSize,
    "data-uniform": flag(uniform),
    "data-radius": radius,
    "data-selected": flag(selected),
    "data-optically-align": opticallyAlign,
    "data-suppress-active-style": flag(suppressActiveStyle),
    "data-disabled": flag(disabled),
  };

  if (asChild) {
    return (
      <Slot.Root className={cn(styles.button, className)} {...dataProps} {...props}>
        {children}
      </Slot.Root>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled}
      className={cn(styles.button, className)}
      {...dataProps}
      {...props}
    >
      <span className={styles.buttonInner}>{children}</span>
    </button>
  );
}

export { Button };
