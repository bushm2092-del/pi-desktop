import { useLingui } from "@lingui/react/macro";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { cn } from "../../lib/utils";

interface CommandMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  /** 行尾的灰色说明，例如聊天所属项目。 */
  detail?: string;
  /** 行尾的快捷键提示。 */
  shortcut?: string;
  onSelect: () => void;
  /** 与打开结果分开的行尾操作。 */
  action?: ReactNode;
}

interface CommandMenuGroup {
  id: string;
  heading: string;
  items: CommandMenuItem[];
}

interface CommandMenuTab {
  id: string;
  label: string;
}

interface CommandMenuProps {
  label: string;
  placeholder: string;
  query: string;
  inputRef?: Ref<HTMLInputElement>;
  onQueryChange: (query: string) => void;
  groups: CommandMenuGroup[];
  /** 没有任何结果时显示的文字。 */
  emptyText: ReactNode;
  tabs?: CommandMenuTab[];
  tab?: string;
  onTabChange?: (id: string) => void;
  className?: string;
}

/** 命令面板：顶部搜索、分组结果、底部过滤标签，支持上下键和回车。 */
function CommandMenu({
  label,
  placeholder,
  query,
  inputRef,
  onQueryChange,
  groups,
  emptyText,
  tabs,
  tab,
  onTabChange,
  className,
}: CommandMenuProps) {
  const { t } = useLingui();
  const results = useRef<HTMLDivElement>(null);
  const resultsId = useId();
  const items = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  const [activeId, setActiveId] = useState<string | undefined>();
  const active = items.find((item) => item.id === activeId) ?? items[0];

  useEffect(() => {
    results.current?.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" });
  }, [active?.id]);

  function move(step: number) {
    if (!active) return;
    const index = items.indexOf(active);
    setActiveId(items[(index + step + items.length) % items.length].id);
  }

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <input
        ref={inputRef}
        autoFocus
        role="combobox"
        aria-label={label}
        aria-expanded={Boolean(active)}
        aria-haspopup="grid"
        aria-controls={resultsId}
        aria-autocomplete="list"
        aria-activedescendant={active ? `${resultsId}-${active.id}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          setActiveId(undefined);
          onQueryChange(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (active && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
            event.preventDefault();
            move(event.key === "ArrowDown" ? 1 : -1);
          } else if (event.key === "Enter" && active) {
            event.preventDefault();
            active.onSelect();
          }
        }}
        className="-mx-1 h-11.5 min-w-0 self-stretch border-0 border-b border-default bg-transparent px-4 pe-10 pb-1.5 text-lg text-default outline-none placeholder:text-tertiary"
      />
      <div className="flex max-h-[min(440px,calc(100dvh-128px))] min-h-24 flex-col gap-1 overflow-y-auto py-1.5 overscroll-contain [scrollbar-width:none]">
        <div ref={results} id={resultsId} role="grid" aria-label={label} hidden={!active}>
          {groups.map((group) => (
            <div key={group.id} role="rowgroup" aria-label={group.heading}>
              <div
                aria-hidden="true"
                className="mb-1 ps-0.75 pe-2 pt-2 text-sm text-secondary select-none"
              >
                {group.heading}
              </div>
              {group.items.map((item) => (
                <div
                  key={item.id}
                  id={`${resultsId}-${item.id}`}
                  role="row"
                  aria-selected={item.id === active?.id}
                  data-active={item.id === active?.id ? "" : undefined}
                  onMouseMove={() => setActiveId(item.id)}
                  onFocus={() => setActiveId(item.id)}
                  className="flex min-w-0 items-stretch rounded-lg text-[14px] leading-[21px] text-default opacity-75 select-none hover:bg-(--color-background-search-result-hover) hover:opacity-100 data-active:bg-(--color-background-secondary-ghost-hover) data-active:opacity-100"
                >
                  <div
                    role="gridcell"
                    onClick={item.onSelect}
                    className="flex min-h-6 min-w-0 flex-1 cursor-interaction items-center gap-2 px-2.5 py-[7px]"
                  >
                    {item.icon ? (
                      <span className="inline-flex size-(--icon-leading-size) flex-none items-center justify-center">
                        {item.icon}
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1 truncate" title={item.label}>
                      {item.label}
                    </span>
                    {item.detail ? (
                      <span className="w-24 shrink-0 truncate text-end text-sm text-secondary">
                        {item.detail}
                      </span>
                    ) : null}
                    {item.shortcut ? (
                      <kbd className="shrink-0 rounded-md bg-current/10 px-1.5 py-0.5 font-sans text-xs leading-none opacity-80">
                        {item.shortcut}
                      </kbd>
                    ) : null}
                  </div>
                  {item.action ? (
                    <div role="gridcell" className="flex shrink-0 items-center pe-2.5">
                      {item.action}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          ))}
        </div>
        {!active ? (
          <p role="status" className="px-3 py-8 text-center text-sm text-tertiary">
            {emptyText}
          </p>
        ) : null}
      </div>
      {tabs ? (
        <div
          role="group"
          aria-label={t`Result type`}
          className="flex shrink-0 items-center gap-px overflow-x-auto border-t border-default py-1 pe-2 select-none"
        >
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.id === tab}
              onClick={() => onTabChange?.(item.id)}
              className="no-drag cursor-interaction flex h-8 shrink-0 items-center rounded-[calc(var(--radius-2xl)-var(--spacing)-1px)] px-3 text-[14px] font-medium text-tertiary hover:bg-(--color-background-secondary-ghost-hover) aria-pressed:bg-(--color-background-secondary-ghost-hover) aria-pressed:text-default focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export { CommandMenu };
export type { CommandMenuGroup, CommandMenuItem, CommandMenuProps, CommandMenuTab };
