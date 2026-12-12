import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { PlusIcon } from "../icons";
import type { DropPosition } from "@pi-desktop/ui/lib/use-drag-reorder";
import type { PanelTab } from "../store";
import { TabItem } from "./tab-item";

interface TabStripProps {
  id: string;
  tabs: PanelTab[];
  activeTabId: string | null;
  busyTabId?: string;
  controls: ReactNode;
  leadingControls?: ReactNode;
  onNewTab?: () => void | Promise<void>;
  onActivateTab?: (id: string) => void;
  onCloseTab?: (id: string) => void;
  onReorderTab?: (sourceId: string, destinationId: string, position: DropPosition) => void;
}

const selectedTabSelector = '[role="tab"][aria-selected="true"]';

function revealActiveTab(strip: HTMLDivElement | null) {
  if (strip && strip.scrollWidth > strip.clientWidth) {
    strip.querySelector(selectedTabSelector)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

export function TabStrip({
  id,
  tabs,
  activeTabId,
  busyTabId,
  controls,
  leadingControls,
  onNewTab,
  onActivateTab,
  onCloseTab,
  onReorderTab,
}: TabStripProps) {
  const { t } = useLingui();
  const strip = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = strip.current;
    if (!element) return;
    const observer = new ResizeObserver(() => revealActiveTab(element));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => revealActiveTab(strip.current), [activeTabId]);

  function focusActiveTab() {
    requestAnimationFrame(() => {
      const selected = strip.current?.querySelector<HTMLElement>(selectedTabSelector);
      if (!selected || selected.closest("[hidden]")) return;
      selected.focus();
      selected.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  }

  function close(tabId: string) {
    onCloseTab?.(tabId);
    focusActiveTab();
  }

  function handleTabKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!activeTabId || !(event.target instanceof HTMLElement) || event.target.getAttribute("role") !== "tab") return;
    const index = tabs.findIndex((tab) => tab.id === activeTabId);
    let next: PanelTab;
    switch (event.key) {
      case "ArrowLeft":
        next = tabs[(index + tabs.length - 1) % tabs.length];
        break;
      case "ArrowRight":
        next = tabs[(index + 1) % tabs.length];
        break;
      case "Home":
        next = tabs[0];
        break;
      case "End":
        next = tabs[tabs.length - 1];
        break;
      case "Delete":
        if (!onCloseTab) return;
        event.preventDefault();
        close(activeTabId);
        return;
      default:
        return;
    }
    event.preventDefault();
    onActivateTab?.(next.id);
    focusActiveTab();
  }

  return (
    <div
      className="right-panel-tab-row draggable divider-hairline-block-end"
      data-app-shell-tab-row="true"
      role="presentation"
    >
      <div
        className="sr-only"
        role="tablist"
        aria-label={t`Panel tabs`}
        aria-orientation="horizontal"
        aria-owns={tabs.map((tab) => `${id}-tab-${tab.id}`).join(" ")}
      />
      {leadingControls}
      <div className="right-panel-tab-tools" data-app-shell-focus-area="right-panel">
        <div
          ref={strip}
          className="right-panel-tab-strip no-drag"
          data-app-shell-tab-strip-controller="right"
          role="presentation"
          style={{ "--right-panel-tab-count": tabs.length }}
          onKeyDown={handleTabKey}
        >
          <div className="right-panel-tab-items" role="presentation">
            {tabs.map((tab) => (
              <TabItem
                key={tab.id}
                id={`${id}-tab-${tab.id}`}
                panelId={`${id}-panel-${tab.id}`}
                tab={tab}
                active={tab.id === activeTabId}
                busy={tab.id === busyTabId}
                onSelect={() => onActivateTab?.(tab.id)}
                onClose={() => close(tab.id)}
                onReorder={onReorderTab}
              />
            ))}
          </div>
        </div>
        <div className="right-panel-tab-add no-drag">
          <IconButton
            iconSize="sm"
            aria-label={t`Add tab`}
            onClick={async () => {
              await onNewTab?.();
              focusActiveTab();
            }}
          >
            <PlusIcon />
          </IconButton>
        </div>
      </div>
      <div className="right-panel-tab-controls" role="presentation">
        {controls}
      </div>
    </div>
  );
}
