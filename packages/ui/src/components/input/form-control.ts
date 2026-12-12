import { cn } from "../../lib/utils";
import { controlRadiusClassName, type ControlRadius, type ControlSize } from "../../lib/control";

/** 表单控件（输入框、下拉框、搜索框）按尺寸给出高度、字号和水平内边距。 */
const sizeClassNames: Record<ControlSize, string> = {
  "2xs": "h-(--control-height-2xs) px-1.5 text-xs",
  xs: "h-(--control-height-xs) px-2 text-xs",
  sm: "h-(--control-height-sm) px-2.5 text-sm",
  md: "h-(--control-height-md) px-3 text-sm",
  lg: "h-(--control-height-lg) px-3 text-base",
  xl: "h-(--control-height-xl) px-4 text-base",
};

const baseClassName =
  "w-full min-w-0 border border-default bg-surface text-default outline-hidden placeholder:text-tertiary focus-visible:border-(--color-ring) disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-(--color-border-danger-outline) aria-invalid:focus-visible:border-(--color-border-danger-outline)";

export interface FormControlProps {
  size?: ControlSize;
  radius?: ControlRadius;
}

/** 返回表单控件外观类名；调用方的 `className` 排在最后以便覆盖。 */
export function formControlClassName({ size = "md", radius }: FormControlProps = {}, className?: string) {
  return cn(baseClassName, sizeClassNames[size], controlRadiusClassName(radius), className);
}
