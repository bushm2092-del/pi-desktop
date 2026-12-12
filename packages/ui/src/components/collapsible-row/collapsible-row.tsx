import type { ReactNode } from "react";
import { Collapsible } from "radix-ui";
import { cn } from "../../lib/utils";
import { ChevronRightIcon } from "../icons/icons";
import { iconClass } from "../../lib/icon-class";

interface CollapsibleRowProps {
  /** 触发行文字，例如「用时 1分钟 1秒」。 */
  label: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}

/** 单行折叠区：灰色文字加箭头，展开后显示内容。 */
function CollapsibleRow({ label, children, defaultOpen, className }: CollapsibleRowProps) {
  return (
    <Collapsible.Root defaultOpen={defaultOpen} className={cn("text-size-chat text-secondary", className)}>
      <Collapsible.Trigger className="group no-drag inline-flex max-w-full cursor-interaction items-center gap-1 text-tertiary select-none hover:text-default focus-visible:ring-2 focus-visible:ring-ring">
        <span className="tabular-nums">{label}</span>
        <ChevronRightIcon
          className={cn(iconClass, "transition-transform group-data-[state=open]:rotate-90")}
        />
      </Collapsible.Trigger>
      <Collapsible.Content>{children}</Collapsible.Content>
    </Collapsible.Root>
  );
}

export { CollapsibleRow };
export type { CollapsibleRowProps };
