import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/utils";
import { formControlClassName, type FormControlProps } from "./form-control";

/** 有槽位时由外层容器承担边框和焦点样式，内部输入框保持透明。 */
const fieldClassName =
  "flex items-center gap-2 has-[input:focus-visible]:border-(--color-ring) has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 has-[input[aria-invalid=true]]:border-(--color-border-danger-outline)";

const bareInputClassName =
  "h-full min-w-0 flex-1 bg-transparent text-[length:inherit] leading-5 text-default outline-hidden select-text placeholder:text-tertiary placeholder:select-none disabled:cursor-not-allowed";

interface InputProps extends Omit<ComponentProps<"input">, "size">, FormControlProps {
  /** 输入框左侧内容，通常是图标，可以是可点击控件。 */
  startSlot?: ReactNode;
  /** 输入框右侧内容。 */
  endSlot?: ReactNode;
  /** 有槽位时作用于外层容器；无槽位时不生效。 */
  containerClassName?: string;
}

function Input({ className, size, radius, startSlot, endSlot, containerClassName, ...props }: InputProps) {
  if (!startSlot && !endSlot) {
    return <input data-slot="input" className={formControlClassName({ size, radius }, className)} {...props} />;
  }
  return (
    <div
      data-slot="input-field"
      className={formControlClassName({ size, radius }, cn(fieldClassName, containerClassName))}
    >
      {startSlot}
      <input data-slot="input" className={cn(bareInputClassName, className)} {...props} />
      {endSlot}
    </div>
  );
}

export { formControlClassName, Input };
export type { FormControlProps } from "./form-control";
export type { InputProps };
