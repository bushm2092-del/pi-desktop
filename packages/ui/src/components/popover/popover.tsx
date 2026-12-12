import type { ComponentProps, ReactNode } from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { cn } from "../../lib/utils";
import { CheckIcon } from "../icons/icons";
import { menuItemClass, menuSurfaceClass } from "../menu/menu";

const Popover = PopoverPrimitive.Root;
const PopoverAnchor = PopoverPrimitive.Anchor;
const PopoverTrigger = PopoverPrimitive.Trigger;

/** 与菜单同款外观的浮层，可放滑块、列表等非菜单内容。 */
function PopoverContent({
  className,
  sideOffset = 4,
  align = "start",
  variant = "menu",
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content> & { variant?: "menu" | "bare" }) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        sideOffset={sideOffset}
        align={align}
        className={cn(variant === "menu" ? menuSurfaceClass : "z-50", "outline-none", className)}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

/** 浮层内的小标题。 */
function PopoverLabel({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("px-[var(--padding-row-x)] py-[var(--padding-row-y)] text-sm text-tertiary", className)}
      {...props}
    />
  );
}

interface PopoverOptionProps extends Omit<ComponentProps<"button">, "children"> {
  checked: boolean;
  children: ReactNode;
  /** 标题下方的灰色说明。 */
  description?: ReactNode;
}

/** 浮层内的单选项：选中时右侧显示对勾。 */
function PopoverOption({ checked, children, description, className, ...props }: PopoverOptionProps) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      className={cn(
        menuItemClass,
        "w-full justify-start text-start hover:bg-secondary-ghost-hover focus-visible:bg-(--color-background-secondary-ghost-hover)",
        className,
      )}
      {...props}
    >
      <span className="flex w-full min-w-0 items-center gap-1.5">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{children}</span>
          {description ? (
            <span className="min-w-0 text-xs leading-dense text-tertiary">{description}</span>
          ) : null}
        </span>
        {checked ? <CheckIcon className="shrink-0" /> : null}
      </span>
    </button>
  );
}

export { Popover, PopoverAnchor, PopoverContent, PopoverLabel, PopoverOption, PopoverTrigger };
