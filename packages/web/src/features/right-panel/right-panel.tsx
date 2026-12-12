import { useLingui } from "@lingui/react/macro";
import { toast } from "@pi-desktop/ui/components/toast";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useEffect, useState } from "react";
import { ResizeHandle, type PanelSizing } from "@/components/resize-handle";
import { useBrowserAutomation } from "./browser/use-browser-automation";
import { BrowserTab } from "./browser/browser-tab";
import { BrowserOverviewButton } from "./browser/browser-overview-button";
import { BrowserOverviewBackButton, BrowserWorkspaceControls } from "./browser/spaces/browser-workspace-controls";
import { LiveSpaces } from "./browser/spaces/live-spaces";
import { useWorkspaceStore } from "../workspace/store";
import { ChangesPanel } from "./changes/changes-panel";
import { SideChatPane } from "../conversation/side-chat/side-chat-pane";
import { useThreads } from "../threads/queries";
import { DiscardFileDialog } from "./file-editor/discard-file-dialog";
import { FileWorkspace } from "./file-editor/file-workspace";
import { PresentationWorkspace } from "./powerpoint/presentation-workspace";
import { FilesPanel } from "./files/files-panel";
import { LauncherTab } from "./new-tab/launcher-tab";
import { PanelFrame } from "./panel-frame";
import { type FileTab, getManagedBrowserSpaceId, isSessionPanelTab, useCurrentRightPanel, useRightPanelStore } from "./store";
import { PanelControls, rightPanelId } from "./tabs/panel-controls";
import { TerminalTab } from "./terminal/terminal-tab";
import "./right-panel-tokens.css";

export function RightPanel({
  compact,
  sizing,
  browserHeaderHost,
}: {
  compact: boolean;
  sizing: PanelSizing;
  browserHeaderHost: HTMLElement | null;
}) {
  const { t } = useLingui();
  const { open, maximized, tabs, activeTabId } = useCurrentRightPanel((panel) => panel);
  const threadId = useWorkspaceStore((state) => state.activeThreadId);
  const { data: threads } = useThreads();
  const browserWorkspace = useWorkspaceStore((state) => state.browserWorkspace);
  const overview = browserWorkspace === "overview";
  const browsing = overview ? null : browserWorkspace;
  const panels = useRightPanelStore((state) => state.panels);
  const visible = open || browserWorkspace !== null;
  const current = browsing
    ? panels.get(browsing.owner)?.tabs.find((tab) => tab.id === browsing.tabId)
    : tabs.find((tab) => tab.id === activeTabId);
  const currentSpaceId = current?.kind === "browser" ? current.space.id : undefined;
  const managedSpaceId = getManagedBrowserSpaceId(current);
  const visibleTabs = browsing
    ? (panels.get(browsing.owner)?.tabs ?? []).filter((tab) => tab.kind === "browser" && tab.space.id === currentSpaceId)
    : tabs.filter((tab) =>
        isSessionPanelTab(tab) && (tab.kind !== "browser" || getManagedBrowserSpaceId(tab) === managedSpaceId))
      .map((tab) => {
        if (tab.kind !== "side-chat") return tab;
        const child = threads?.find(({ id }) => id === tab.threadId);
        return { ...tab, title: child && child.title !== "新聊天" ? child.title : "" };
      });
  const visibleTabId = browsing ? browsing.tabId : !browserWorkspace && open ? activeTabId : null;
  const automation = useBrowserAutomation(
    browsing ? browsing.owner : threadId,
    current?.kind === "browser" ? visibleTabId : null,
  );
  // 后台会话保留终端和浏览器实例，切回来时继续使用。
  const mountedTabs = Array.from(panels.values()).flatMap((panel) => panel.tabs);
  const { openNewTab, activateTab, closeTab, reorderTab, addBrowserSpaceTab, openBrowserSpace } = useRightPanelStore.getState();
  const [discarding, setDiscarding] = useState<FileTab>();
  const dirty = mountedTabs.some((tab) => tab.kind === "file" && tab.dirty);

  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  async function addTabToSpace() {
    try {
      await addBrowserSpaceTab();
    } catch {
      toast.error(t`Could not open browser tab`);
    }
  }

  function closePanelTab(id: string) {
    const tab = visibleTabs.find((entry) => entry.id === id);
    if (tab?.kind === "file" && tab.dirty) {
      setDiscarding(tab);
      return;
    }
    closeTab(id);
    if (tab?.kind !== "launcher" || visibleTabs.length !== 1) return;
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLButtonElement>(`[data-app-shell-titlebar] button[aria-controls="${rightPanelId}"]`)
        ?.focus();
    });
  }

  return (
    <PanelFrame
      id={rightPanelId}
      hidden={!visible}
      inert={!visible}
      data-browser-background={!visible && mountedTabs.some((tab) => tab.kind === "browser") || undefined}
      className={cn(
        "right-panel-split w-(--app-shell-right-panel-width)",
        !compact && "divider-hairline-inline-start",
        !compact && (browserWorkspace || maximized) && "mt-(--app-shell-titlebar-height)",
      )}
      data-app-shell-focus-area="right-panel"
      tabs={visibleTabs}
      mountedTabs={mountedTabs}
      activeTabId={visibleTabId}
      busyTabId={automation.busyTabId}
      tabStripHost={browsing ? browserHeaderHost : null}
      leadingControls={browsing && <BrowserOverviewBackButton />}
      controls={browsing ? <BrowserWorkspaceControls owner={browsing.owner} /> : (
        <div className="no-drag flex shrink-0 items-center gap-toolbar-action">
          {compact && <BrowserOverviewButton />}
          <PanelControls showMaximize={!compact} />
        </div>
      )}
      alternateView={overview && <LiveSpaces threadId={threadId} headerHost={browserHeaderHost} />}
      onNewTab={browsing ? addTabToSpace : openNewTab}
      onActivateTab={browsing ? (id) => openBrowserSpace(browsing.owner, id) : activateTab}
      onCloseTab={closePanelTab}
      onReorderTab={reorderTab}
      renderTab={(tab, active) => {
        switch (tab.kind) {
          case "launcher":
            return open && active ? <LauncherTab id={tab.id} /> : null;
          case "terminal":
            return <TerminalTab tab={tab} active={open && active} />;
          case "file":
            return /\.pptx$/i.test(tab.path)
              ? <PresentationWorkspace tab={tab} active={open && active} />
              : <FileWorkspace tab={tab} active={open && active} />;
          case "files":
            return <FilesPanel tab={tab} active={open && active} />;
          case "changes":
            return <ChangesPanel tab={tab} active={open && active} />;
          case "browser":
            return <BrowserTab tab={tab} />;
          case "side-chat":
            return active && threadId ? <SideChatPane threadId={tab.threadId} owner={threadId} /> : null;
        }
      }}
    >
      {!compact && open && !browserWorkspace && !maximized ? (
        <ResizeHandle
          edge="start"
          label={t`Resize split view`}
          controls={rightPanelId}
          sizing={sizing}
          showGuide={false}
        />
      ) : null}
      <DiscardFileDialog
        file={discarding?.title ?? null}
        onCancel={() => setDiscarding(undefined)}
        onDiscard={() => {
          if (discarding) closeTab(discarding.id);
          setDiscarding(undefined);
        }}
      />
    </PanelFrame>
  );
}
