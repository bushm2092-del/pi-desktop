import type { ComponentProps } from "react";
import { ContextMenu as Primitive } from "radix-ui";
import { cn } from "../../lib/utils";
import { ChevronRightIcon } from "../icons/icons";
import { MenuRow, MenuSizeProvider, menuItemClassName, menuSeparatorClass, menuSurfaceClassName, useMenuSize } from "../menu/menu";

export const ContextMenu = Primitive.Root;
export const ContextMenuTrigger = Primitive.Trigger;
export const ContextMenuSub = Primitive.Sub;

export function ContextMenuContent({ children, className, ...props }: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content className={menuSurfaceClassName({ size: "sm" }, cn("min-w-40", className))} {...props}>
        <MenuSizeProvider value="sm">{children}</MenuSizeProvider>
      </Primitive.Content>
    </Primitive.Portal>
  );
}

export function ContextMenuSubContent({ children, className, ...props }: ComponentProps<typeof Primitive.SubContent>) {
  return (
    <Primitive.Portal>
      <Primitive.SubContent className={menuSurfaceClassName({ size: "sm" }, cn("min-w-40", className))} {...props}>
        <MenuSizeProvider value="sm">{children}</MenuSizeProvider>
      </Primitive.SubContent>
    </Primitive.Portal>
  );
}

type RowProps = Pick<ComponentProps<typeof MenuRow>, "icon" | "children">;

export function ContextMenuItem({ icon, children, className, ...props }: ComponentProps<typeof Primitive.Item> & RowProps) {
  const size = useMenuSize();
  return (
    <Primitive.Item className={menuItemClassName({ size }, className)} {...props}>
      <MenuRow icon={icon}>{children}</MenuRow>
    </Primitive.Item>
  );
}

export function ContextMenuSubTrigger({ children, className, ...props }: ComponentProps<typeof Primitive.SubTrigger>) {
  const size = useMenuSize();
  return (
    <Primitive.SubTrigger className={menuItemClassName({ size }, className)} {...props}>
      <MenuRow trailing={<ChevronRightIcon className="size-(--control-icon-size-xs) text-tertiary" />}>{children}</MenuRow>
    </Primitive.SubTrigger>
  );
}

export function ContextMenuSeparator({ className, ...props }: ComponentProps<typeof Primitive.Separator>) {
  return <Primitive.Separator className={cn(menuSeparatorClass, className)} {...props} />;
}
