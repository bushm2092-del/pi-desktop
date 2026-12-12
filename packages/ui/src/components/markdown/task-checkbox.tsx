import { Checkbox } from "radix-ui";
import { CheckIcon } from "../icons/icons";

/** 任务清单里只读的复选框。 */
export function TaskCheckbox({ checked }: { checked: boolean }) {
  return (
    <span className="relative me-1.5 inline-flex cursor-default align-[-0.125rem]">
      <Checkbox.Root
        checked={checked}
        disabled
        className="pointer-events-none flex size-3.5 shrink-0 items-center justify-center rounded-xs border border-(--color-border-strong) shadow-sm outline-none data-[state=checked]:bg-(--color-background-primary-soft) data-[state=checked]:text-default"
      >
        <Checkbox.Indicator className="flex size-full items-center justify-center text-current">
          <CheckIcon />
        </Checkbox.Indicator>
      </Checkbox.Root>
    </span>
  );
}
