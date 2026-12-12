import type { ComponentProps } from "react";
import { cn } from "../../lib/utils";

/** 键帽：灰底小圆角，用于展示快捷键。 */
function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-flex h-6 items-center rounded-md bg-(--color-background-secondary-ghost-hover) px-2 font-sans text-sm leading-none text-secondary",
        className,
      )}
      {...props}
    />
  );
}

export { Kbd };
