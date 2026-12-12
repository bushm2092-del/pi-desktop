import type { ComponentProps, ReactNode } from "react";
import type { ControlSize } from "../../lib/control";
import { cn } from "../../lib/utils";
import {
  MenuRow,
  MenuSizeProvider,
  menuItemClassName,
  menuSurfaceClassName,
  useMenuSize,
  type MenuSurfaceProps,
} from "../menu/menu";

interface MenuListProps extends MenuSurfaceProps, Omit<ComponentProps<"div">, "children"> {
  /** 列表标题，同时作为 listbox 的无障碍名称。 */
  label: string;
  /** listbox 的 id，供输入框的 `aria-activedescendant` 引用。 */
  listId: string;
  /** 列表下方的状态文字，例如“加载中”。 */
  status?: ReactNode;
  size?: ControlSize;
  children: ReactNode;
}

/**
 * 非 Radix 的建议列表：浮层容器、标题、可滚动的 listbox 和状态行。
 * 选项用 `MenuOption`，焦点留在外部输入框。
 */
function MenuList({
  label,
  listId,
  status,
  size = "sm",
  radius,
  className,
  children,
  ...props
}: MenuListProps) {
  return (
    <div
      className={menuSurfaceClassName({ size, radius }, cn("flex-col overflow-hidden", className))}
      {...props}
    >
      <MenuSizeProvider value={size}>
        <div aria-hidden="true" className="px-[var(--padding-row-x)] py-1 text-sm text-tertiary">
          {label}
        </div>
        <div
          id={listId}
          role="listbox"
          aria-label={label}
          className="vertical-scroll-fade-mask min-h-0 overflow-y-auto overscroll-contain"
        >
          {children}
        </div>
        {status ? (
          <p role="status" className="px-2 py-1.5 text-sm text-tertiary">
            {status}
          </p>
        ) : null}
      </MenuSizeProvider>
    </div>
  );
}

interface MenuOptionProps extends Omit<ComponentProps<"button">, "children"> {
  icon?: ReactNode;
  children: ReactNode;
  description?: ReactNode;
  shortcut?: ReactNode;
  /** 当前高亮项，输出 `aria-selected` 和 `aria-current`。 */
  active?: boolean;
}

/** `MenuList` 里的选项；阻止 mousedown 以保留输入框焦点。 */
function MenuOption({ icon, children, description, shortcut, active, className, ...props }: MenuOptionProps) {
  const size = useMenuSize();
  return (
    <button
      type="button"
      role="option"
      tabIndex={-1}
      aria-selected={Boolean(active)}
      aria-current={active || undefined}
      className={menuItemClassName({ size }, className)}
      onMouseDown={(event) => event.preventDefault()}
      {...props}
    >
      <MenuRow icon={icon} description={description} shortcut={shortcut}>
        {children}
      </MenuRow>
    </button>
  );
}

export { MenuList, MenuOption };
export type { MenuListProps, MenuOptionProps };
