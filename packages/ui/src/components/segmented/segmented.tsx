import type { ReactNode } from "react";
import "../button/button-tokens.css";
import type { ControlRadius, ControlSize } from "../../lib/control";
import { cn } from "../../lib/utils";
import { Tabs, TabsList, TabsTrigger } from "../tabs/tabs";

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** 文字前的图标。 */
  icon?: ReactNode;
  disabled?: boolean;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onValueChange: (value: T) => void;
  /** 无障碍标签。 */
  label: string;
  disabled?: boolean;
  size?: ControlSize;
  radius?: ControlRadius;
  className?: string;
}

/** 外壳圆角写入变量，选项圆角在其基础上减去内边距。 */
const radiusClassNames: Record<ControlRadius | "default", string> = {
  default: "[--segmented-radius:var(--control-radius-default)]",
  sm: "[--segmented-radius:var(--control-radius-sm)]",
  md: "[--segmented-radius:var(--control-radius-md)]",
  lg: "[--segmented-radius:var(--control-radius-lg)]",
  xl: "[--segmented-radius:var(--control-radius-xl)]",
  full: "[--segmented-radius:var(--control-radius-full)]",
};

/** 高度、字号和左右留白与 Button 同一档位，并列放置时不会错位。类名必须写成完整字面量，Tailwind 才能扫描到。 */
const sizeClassNames: Record<ControlSize, { root: string; trigger: string }> = {
  "2xs": {
    root: "h-(--control-height-2xs)",
    trigger: "px-(--control-gutter-2xs) text-(length:--control-font-size-sm)",
  },
  xs: {
    root: "h-(--control-height-xs)",
    trigger: "px-(--control-gutter-xs) text-(length:--control-font-size-md)",
  },
  sm: {
    root: "h-(--control-height-sm)",
    trigger: "px-(--control-gutter-sm) text-(length:--control-font-size-md)",
  },
  md: {
    root: "h-(--control-height-md)",
    trigger: "px-(--control-gutter-md) text-(length:--control-font-size-md)",
  },
  lg: {
    root: "h-(--control-height-lg)",
    trigger: "px-(--control-gutter-md) text-(length:--control-font-size-md)",
  },
  xl: {
    root: "h-(--control-height-xl)",
    trigger: "px-(--control-gutter-lg) text-(length:--control-font-size-lg)",
  },
};

/** 分段控件：互斥选项，选中即生效，基于 Radix Tabs。 */
function Segmented<T extends string>({
  value,
  options,
  onValueChange,
  label,
  disabled,
  size = "md",
  radius,
  className,
}: SegmentedProps<T>) {
  return (
    <Tabs value={value} onValueChange={(next) => onValueChange(next as T)} activationMode="automatic">
      <TabsList
        variant="segmented"
        aria-label={label}
        className={cn(
          sizeClassNames[size].root,
          radiusClassNames[radius ?? "default"],
          "rounded-(--segmented-radius)",
          className,
        )}
      >
        {options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            disabled={disabled || option.disabled}
            className={cn(
              "h-full rounded-[max(0px,calc(var(--segmented-radius)-2px))] py-0",
              sizeClassNames[size].trigger,
            )}
          >
            {option.icon}
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export { Segmented };
export type { SegmentedOption, SegmentedProps };
