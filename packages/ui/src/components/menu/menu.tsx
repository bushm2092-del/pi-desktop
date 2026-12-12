import { createContext, useContext, type ComponentProps, type ReactNode } from "react";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import { controlRadiusClassNames, type ControlRadius, type ControlSize } from "../../lib/control";
import { cn } from "../../lib/utils";
import { CheckIcon, ChevronRightIcon } from "../icons/icons";
import { iconClass } from "../../lib/icon-class";
import "./menu-tokens.css";

const Menu = MenuPrimitive.Root;
const MenuTrigger = MenuPrimitive.Trigger;
const MenuSub = MenuPrimitive.Sub;

const menuSurfaceClass =
  "no-drag z-50 m-px flex min-w-[var(--app-menu-min-width,220px)] max-w-[min(320px,calc(100dvw-16px))] select-none flex-col overflow-y-auto rounded-2xl bg-(--color-surface-elevated-secondary) p-[var(--app-menu-gutter,var(--spacing))] text-default shadow-(--shadow-dropdown-overlay) ring-(--color-border-overlay) ring-(length:--dropdown-overlay-ring-width)";

const menuItemClass =
  "no-drag group flex min-h-(--app-menu-item-height,0px) shrink-0 cursor-interaction items-center justify-center rounded-xl p-[var(--app-menu-item-padding,var(--padding-row-y)_var(--padding-row-x))] text-sm text-default outline-none data-[disabled]:cursor-default data-[disabled]:opacity-50 data-[highlighted]:bg-secondary-ghost-hover data-[state=open]:bg-secondary-ghost-hover aria-[current=true]:bg-(--color-background-secondary-ghost-hover)";

/** 指定 `size` 后菜单变紧凑：宽度由内容决定，行高取控件高度；内边距和圆角沿用默认令牌。 */
const compactSurfaceClassNames = "min-w-0";
const compactItemClassNames: Record<ControlSize, string> = {
  "2xs": "min-h-(--control-height-2xs)",
  xs: "min-h-(--control-height-xs)",
  sm: "min-h-(--control-height-sm)",
  md: "min-h-(--control-height-md)",
  lg: "min-h-(--control-height-lg)",
  xl: "min-h-(--control-height-xl)",
};
const compactItemBaseClassName = "w-full justify-start overflow-hidden text-start pointer-coarse:min-h-10";

const MenuSizeContext = createContext<ControlSize | undefined>(undefined);

/** 给子级菜单项提供统一的紧凑尺寸，`MenuContent` 与 `MenuList` 内部使用。 */
const MenuSizeProvider = MenuSizeContext.Provider;
const useMenuSize = () => useContext(MenuSizeContext);

function menuSurfaceClassName({ size, radius }: { size?: ControlSize; radius?: ControlRadius }, className?: string) {
  return cn(menuSurfaceClass, size && compactSurfaceClassNames, radius && controlRadiusClassNames[radius], className);
}

function menuItemClassName({ size, radius }: { size?: ControlSize; radius?: ControlRadius }, className?: string) {
  return cn(
    menuItemClass,
    size && [compactItemClassNames[size], compactItemBaseClassName],
    radius && controlRadiusClassNames[radius],
    className,
  );
}

interface MenuSurfaceProps {
  /** 紧凑尺寸，同时作用于内部所有菜单项；不传则用默认的宽松布局。 */
  size?: ControlSize;
  /** 弹层圆角。 */
  radius?: ControlRadius;
}

function MenuContent({
  className,
  sideOffset = 4,
  size,
  radius,
  children,
  ...props
}: ComponentProps<typeof MenuPrimitive.Content> & MenuSurfaceProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content
        sideOffset={sideOffset}
        className={menuSurfaceClassName({ size, radius }, className)}
        {...props}
      >
        <MenuSizeProvider value={size}>{children}</MenuSizeProvider>
      </MenuPrimitive.Content>
    </MenuPrimitive.Portal>
  );
}

function MenuSubContent({
  className,
  sideOffset = 4,
  size,
  radius,
  children,
  ...props
}: ComponentProps<typeof MenuPrimitive.SubContent> & MenuSurfaceProps) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.SubContent
        sideOffset={sideOffset}
        className={menuSurfaceClassName({ size, radius }, className)}
        {...props}
      >
        <MenuSizeProvider value={size}>{children}</MenuSizeProvider>
      </MenuPrimitive.SubContent>
    </MenuPrimitive.Portal>
  );
}

interface MenuRowProps {
  /** 左侧图标，放入固定宽度的图标槽。 */
  icon?: ReactNode;
  children: ReactNode;
  /** 标题后面的灰色说明文字。 */
  description?: ReactNode;
  /** 右侧快捷键。 */
  shortcut?: ReactNode;
  /** 右侧自定义内容，例如外链图标。 */
  trailing?: ReactNode;
}

/** 空间不足时先截断说明文字，标题始终完整显示。 */
function MenuRow({ icon, children, description, shortcut, trailing }: MenuRowProps) {
  return (
    <div
      data-menu-row-content="true"
      className="flex w-full min-w-0 items-center gap-(--spacing-menu-item-content,calc(var(--spacing)*1.5))"
    >
      {icon && (
        <span
          data-leading-icon-slot="menu"
          className="inline-flex size-(--icon-leading-size) flex-none items-center justify-center [&>img]:size-(--control-icon-size-xs) [&>img]:rounded-[3px]"
        >
          {icon}
        </span>
      )}
      <span className="flex min-w-0 flex-1 items-baseline gap-(--spacing-menu-item-content,calc(var(--spacing)*1.5))">
        <span className={cn("truncate", description && "max-w-full shrink-0")}>{children}</span>
        {description && (
          <span className="min-w-0 flex-1 truncate text-sm text-secondary">{description}</span>
        )}
      </span>
      {shortcut && <span className="ms-2 shrink-0 text-xs text-secondary">{shortcut}</span>}
      {trailing}
    </div>
  );
}

interface MenuItemProps extends Omit<ComponentProps<typeof MenuPrimitive.Item>, "children">, MenuRowProps {
  /** 当前高亮项（例如补全列表的选中行），输出 `aria-current`。 */
  active?: boolean;
  radius?: ControlRadius;
}

function MenuItem({
  className,
  icon,
  children,
  description,
  shortcut,
  trailing,
  active,
  radius,
  ...props
}: MenuItemProps) {
  const size = useMenuSize();
  return (
    <MenuPrimitive.Item
      className={menuItemClassName({ size, radius }, className)}
      aria-current={active || undefined}
      {...props}
    >
      <MenuRow icon={icon} description={description} shortcut={shortcut} trailing={trailing}>
        {children}
      </MenuRow>
    </MenuPrimitive.Item>
  );
}

function MenuCheckboxItem({
  className,
  children,
  ...props
}: ComponentProps<typeof MenuPrimitive.CheckboxItem>) {
  const size = useMenuSize();
  return (
    <MenuPrimitive.CheckboxItem className={menuItemClassName({ size }, className)} {...props}>
      <MenuRow
        trailing={
          <span className="ms-3 inline-flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
            <MenuPrimitive.ItemIndicator>
              <CheckIcon />
            </MenuPrimitive.ItemIndicator>
          </span>
        }
      >
        {children}
      </MenuRow>
    </MenuPrimitive.CheckboxItem>
  );
}

interface MenuSubTriggerProps extends Omit<ComponentProps<typeof MenuPrimitive.SubTrigger>, "children"> {
  icon?: ReactNode;
  children: ReactNode;
}

function MenuSubTrigger({ className, icon, children, ...props }: MenuSubTriggerProps) {
  const size = useMenuSize();
  return (
    <MenuPrimitive.SubTrigger className={menuItemClassName({ size }, cn("w-full", className))} {...props}>
      <MenuRow icon={icon} trailing={<ChevronRightIcon className={cn(iconClass, "text-tertiary")} />}>
        {children}
      </MenuRow>
    </MenuPrimitive.SubTrigger>
  );
}

function MenuLabel({ className, ...props }: ComponentProps<typeof MenuPrimitive.Label>) {
  return (
    <MenuPrimitive.Label
      className={cn("px-[var(--padding-row-x)] py-1 text-sm text-tertiary", className)}
      {...props}
    />
  );
}

const menuSeparatorClass =
  "mx-[var(--app-menu-separator-inset,var(--padding-row-x))] my-[var(--app-menu-separator-gutter,var(--spacing))] h-px bg-border";

function MenuSeparator({ className, ...props }: ComponentProps<typeof MenuPrimitive.Separator>) {
  return (
    <MenuPrimitive.Separator
      className={cn(
        menuSeparatorClass,
        className,
      )}
      {...props}
    />
  );
}

export {
  menuItemClass,
  menuItemClassName,
  menuSeparatorClass,
  menuSurfaceClass,
  menuSurfaceClassName,
  MenuSizeProvider,
  useMenuSize,
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuRow,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
};
export type { MenuItemProps, MenuSurfaceProps };
