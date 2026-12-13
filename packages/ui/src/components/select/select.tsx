import type { ComponentProps, ReactNode } from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { cn } from "../../lib/utils";
import { CheckIcon, ChevronRightIcon } from "../icons/icons";
import { formControlClassName, type FormControlProps } from "../input/input";
import { dropdownElevation } from "../menu/dropdown-elevation";

interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps
  extends
    FormControlProps,
    Pick<
      ComponentProps<typeof SelectPrimitive.Root>,
      "value" | "defaultValue" | "onValueChange" | "disabled" | "required" | "name" | "form"
    >,
    Pick<
      ComponentProps<typeof SelectPrimitive.Trigger>,
      | "id"
      | "autoFocus"
      | "className"
      | "aria-label"
      | "aria-labelledby"
      | "aria-describedby"
      | "aria-invalid"
    > {
  options: readonly SelectOption[];
  placeholder?: string;
  /** 显示在当前值前面的图标。 */
  icon?: ReactNode;
}

const scrollButton = "flex h-6 shrink-0 items-center justify-center text-tertiary";

export function Select({
  options,
  placeholder,
  icon,
  className,
  size,
  radius,
  value,
  defaultValue,
  onValueChange,
  disabled,
  required,
  name,
  form,
  ...trigger
}: SelectProps) {
  return (
    <SelectPrimitive.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      disabled={disabled}
      required={required}
      name={name}
      form={form}
    >
      <SelectPrimitive.Trigger
        data-slot="select-trigger"
        className={formControlClassName(
          { size, radius },
          cn(
            "no-drag flex cursor-interaction items-center justify-between gap-2 text-start font-normal data-[placeholder]:text-tertiary",
            className,
          ),
        )}
        {...trigger}
      >
        {icon ? <span className="flex shrink-0 items-center text-secondary">{icon}</span> : null}
        <span className="min-w-0 flex-1 truncate">
          <SelectPrimitive.Value placeholder={placeholder} />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronRightIcon aria-hidden="true" className="size-4 shrink-0 rotate-90 text-tertiary" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className={`no-drag z-50 flex max-h-[min(320px,var(--radix-select-content-available-height))] min-w-(--radix-select-trigger-width) flex-col overflow-hidden rounded-xl bg-(--color-surface-elevated-secondary) text-default ${dropdownElevation}`}
        >
          <SelectPrimitive.ScrollUpButton className={scrollButton}>
            <ChevronRightIcon aria-hidden="true" className="size-4 -rotate-90" />
          </SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="min-h-0 p-1">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="flex h-(--radix-select-trigger-height) cursor-interaction items-center gap-2 rounded-lg px-2 text-sm outline-none select-none data-[disabled]:cursor-default data-[disabled]:opacity-50 data-[highlighted]:bg-secondary-ghost-hover"
              >
                <span className="min-w-0 flex-1 truncate">
                  <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                </span>
                <span
                  className="flex size-[calc(var(--radix-select-trigger-height)/2)] shrink-0 items-center justify-center text-secondary"
                  aria-hidden="true"
                >
                  <SelectPrimitive.ItemIndicator asChild>
                    <CheckIcon className="size-full" />
                  </SelectPrimitive.ItemIndicator>
                </span>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className={scrollButton}>
            <ChevronRightIcon aria-hidden="true" className="size-4 rotate-90" />
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

export type { SelectOption, SelectProps };
