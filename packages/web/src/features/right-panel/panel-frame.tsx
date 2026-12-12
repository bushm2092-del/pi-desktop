import { useLingui } from "@lingui/react/macro";
import { useId, type ComponentPropsWithRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { DropPosition } from "@pi-desktop/ui/lib/use-drag-reorder";
import { cn } from "@pi-desktop/ui/lib/utils";
import type { PanelTab } from "./store";
import { TabStrip } from "./tabs/tab-strip";
import "./right-panel.css";

interface PanelFrameProps extends ComponentPropsWithRef<"aside"> {
  tabs: PanelTab[];
  mountedTabs?: PanelTab[];
  activeTabId: string | null;
  busyTabId?: string;
  controls: ReactNode;
  leadingControls?: ReactNode;
  tabStripHost?: HTMLElement | null;
  alternateView?: ReactNode;
  renderTab: (tab: PanelTab, active: boolean) => ReactNode;
  onNewTab?: () => void | Promise<void>;
  onActivateTab?: (id: string) => void;
  onCloseTab?: (id: string) => void;
  onReorderTab?: (sourceId: string, destinationId: string, position: DropPosition) => void;
}

export function PanelFrame({
  tabs,
  mountedTabs = tabs,
  activeTabId,
  busyTabId,
  controls,
  leadingControls,
  tabStripHost,
  alternateView,
  renderTab,
  onNewTab,
  onActivateTab,
  onCloseTab,
  onReorderTab,
  children,
  className,
  ...asideProps
}: PanelFrameProps) {
  const { t } = useLingui();
  const id = useId();
  const tabStrip = !asideProps.hidden && !alternateView && (
    <TabStrip
      id={id}
      tabs={tabs}
      activeTabId={activeTabId}
      busyTabId={busyTabId}
      leadingControls={leadingControls}
      controls={controls}
      onNewTab={onNewTab}
      onActivateTab={onActivateTab}
      onCloseTab={onCloseTab}
      onReorderTab={onReorderTab}
    />
  );
  return (
    <aside aria-label={t`Side panel`} className={cn("right-panel", className)} {...asideProps}>
      {children}
      {tabStripHost ? createPortal(tabStrip, tabStripHost) : tabStrip}
      <div className="right-panel-tabs" data-app-shell-tabs="true">
        <div className="right-panel-tab-panels">
          {mountedTabs.map((tab) => (
            <div
              key={tab.id}
              id={id + "-panel-" + tab.id}
              role="tabpanel"
              aria-labelledby={id + "-tab-" + tab.id}
              data-app-shell-tab-panel-controller="right"
              data-tab-id={tab.id}
              tabIndex={-1}
              data-browser-page={tab.kind === "browser" || undefined}
              inert={tab.id !== activeTabId}
              aria-hidden={tab.id !== activeTabId}
              hidden={tab.id !== activeTabId}
              className="right-panel-tab-panel"
            >
              {renderTab(tab, tab.id === activeTabId)}
            </div>
          ))}
        </div>
      </div>
      {alternateView}
    </aside>
  );
}
