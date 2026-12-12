import { MenuContent, MenuSubContent } from "@pi-desktop/ui/components/menu";
import { cn } from "@pi-desktop/ui/lib/utils";
import type { ComponentProps } from "react";

const surfaceClass =
  "max-h-(--radix-dropdown-menu-content-available-height) min-w-52 [--spacing-menu-item-content:calc(var(--spacing)*2)] [&_[data-leading-icon-slot=menu]]:text-tertiary";

export function SidebarActionMenuContent({ className, ...props }: ComponentProps<typeof MenuContent>) {
  return <MenuContent align="start" className={cn(surfaceClass, className)} {...props} />;
}

export function SidebarActionMenuSubContent({ className, ...props }: ComponentProps<typeof MenuSubContent>) {
  return <MenuSubContent className={cn(surfaceClass, className)} {...props} />;
}
