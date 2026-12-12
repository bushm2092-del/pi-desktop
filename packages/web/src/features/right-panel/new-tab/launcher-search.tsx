import { useLingui } from "@lingui/react/macro";
import type { MethodResult } from "@pi-desktop/protocol";
import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { SearchIcon } from "../icons";
import styles from "../viewer-controls.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";

export type FileMatch = MethodResult<"files.list">[number];

interface LauncherSearchProps {
  filesAvailable: boolean;
  value?: string;
  matches?: FileMatch[];
  onChange?: (value: string) => void;
  onPick?: (entry: FileMatch) => void;
  onSubmit?: () => void;
  invalid?: boolean;
}

export function LauncherSearch({
  filesAvailable,
  value = "",
  matches = [],
  onChange,
  onPick,
  onSubmit,
  invalid,
}: LauncherSearchProps) {
  const { t } = useLingui();
  const listId = useId();
  const hintId = useId();
  const [expanded, setExpanded] = useState(false);
  const [activePath, setActivePath] = useState<string | null>(null);
  const open = expanded && matches.length > 0;
  const activeIndex = open ? matches.findIndex((entry) => entry.path === activePath) : -1;
  const activeOptionId = activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined;
  const label = filesAvailable ? t`Search files or enter a URL` : t`Enter a URL`;

  useEffect(() => {
    if (activeOptionId) document.getElementById(activeOptionId)?.scrollIntoView({ block: "nearest" });
  }, [activeOptionId]);

  function pick(entry: FileMatch) {
    setActivePath(null);
    onPick?.(entry);
  }

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setExpanded(false);
      setActivePath(null);
    }
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && matches.length) {
      event.preventDefault();
      setExpanded(true);
      const next =
        event.key === "ArrowDown" ? activeIndex + 1 : activeIndex < 0 ? matches.length - 1 : activeIndex - 1;
      setActivePath(matches[(next + matches.length) % matches.length].path);
    }
  }

  return (
    <form
      role="search"
      className="right-panel-launcher-search"
      onSubmit={(event) => {
        event.preventDefault();
        if (activeIndex >= 0) pick(matches[activeIndex]);
        else onSubmit?.();
      }}
    >
      <div
        data-menu-overlay-surface="true"
        className={cn(styles.capsule, styles.controlSurface, "right-panel-launcher-search-capsule")}
      >
        <div className="right-panel-launcher-search-row">
          <SearchIcon />
          <div className="right-panel-launcher-search-field">
            <input
              type="text"
              role="combobox"
              dir="ltr"
              data-browser-sidebar-address-input="true"
              aria-label={label}
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={open ? listId : undefined}
              aria-activedescendant={activeOptionId}
              aria-describedby={invalid ? hintId : undefined}
              placeholder={label}
              autoComplete="off"
              spellCheck={false}
              value={value}
              onFocus={() => setExpanded(true)}
              onBlur={() => {
                setExpanded(false);
                setActivePath(null);
              }}
              onChange={(event) => {
                onChange?.(event.target.value);
                setExpanded(true);
                setActivePath(null);
              }}
              onKeyDown={handleKey}
            />
          </div>
        </div>
      </div>
      {open ? (
        <ul id={listId} role="listbox" aria-label={t`Files`} className="right-panel-launcher-results">
          {matches.map((entry, index) => (
            <li
              id={`${listId}-${index}`}
              key={entry.path}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(entry)}
            >
              {entry.name}
              {entry.directory ? "/" : ""}
            </li>
          ))}
        </ul>
      ) : null}
      {invalid ? (
        <p role="status" id={hintId} className="right-panel-launcher-hint">
          {t`Enter a valid URL or select a project to search files.`}
        </p>
      ) : null}
    </form>
  );
}
