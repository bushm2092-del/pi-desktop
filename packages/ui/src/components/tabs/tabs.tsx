import type { ComponentProps } from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "../../lib/utils";

function Tabs({ activationMode = "manual", ...props }: ComponentProps<typeof TabsPrimitive.Root>) {
  return <TabsPrimitive.Root activationMode={activationMode} {...props} />;
}

const segmentedListClassName = "bg-(--color-background-secondary-ghost-hover) p-0.5";

function TabsList({
  className,
  variant = "default",
  ...props
}: ComponentProps<typeof TabsPrimitive.List> & {
  /** `segmented` 为带底色的分段控件外壳。 */
  variant?: "default" | "segmented";
}) {
  return (
    <TabsPrimitive.List
      data-variant={variant}
      className={cn(
        "relative inline-flex min-w-0 max-w-full items-center gap-0.5 overflow-x-auto overflow-y-hidden hide-scrollbar",
        variant === "segmented" && segmentedListClassName,
        className,
      )}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "no-drag button-toolbar flex shrink-0 cursor-interaction items-center gap-1 rounded-button-toolbar border border-transparent py-0 text-sm leading-[18px] whitespace-nowrap text-tertiary select-none",
        "disabled:cursor-default disabled:opacity-40 aria-disabled:cursor-default aria-disabled:opacity-40",
        "focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 focus-visible:ring-inset focus-visible:outline-none",
        "not-disabled:not-aria-disabled:hover:bg-secondary-ghost-hover",
        "data-[state=active]:bg-(--color-background-segmented-selected) data-[state=active]:text-default",
        "data-[state=active]:not-disabled:not-aria-disabled:hover:bg-(--color-background-segmented-selected-hover)",
        className,
      )}
      {...props}
    />
  );
}

function TabsCount({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("ms-0.5 text-tertiary", className)} {...props} />;
}

function TabsContent({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn("min-h-0 outline-none", className)} {...props} />;
}

export { Tabs, TabsContent, TabsCount, TabsList, TabsTrigger };
