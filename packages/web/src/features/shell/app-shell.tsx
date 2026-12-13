import { useLingui } from "@lingui/react/macro";
import { useLayoutEffect, useRef, useState } from "react";
import { ResizeHandle } from "@/components/resize-handle";
import { ConversationPage } from "../conversation/conversation-page";
import { SessionBoard } from "../session-board/session-board";
import { HomePage } from "../home/home-page";
import { useWorkspaceStore } from "../workspace/store";
import { RightPanel } from "../right-panel/right-panel";
import { SidebarPanel } from "../sidebar/sidebar-panel";
import { Titlebar } from "./titlebar";
import { useThreadNavigation } from "./use-thread-navigation";
import { useWorkspaceView } from "../workspace/use-workspace-view";
import { MainSurface } from "./main-surface";
import { usePreferences } from "../settings/preferences";
import { usePanelLayout } from "./use-panel-layout";
import { useCompactWorkspace } from "./compact-workspace";
import { useDevicePixelRatio } from "./use-device-pixel-ratio";
import { useMobileViewport } from "./use-mobile-viewport";
import "./app-shell-tokens.css";
import "./app-shell-window.css";
import styles from "./app-shell.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";

export function AppShell() {
  const { t } = useLingui();
  const compact = useCompactWorkspace();
  const devicePixelRatio = useDevicePixelRatio();
  const workspaceReady = useWorkspaceView();
  useThreadNavigation(workspaceReady);
  const boardOpen = useWorkspaceStore(state => state.boardOpen);
  const activeThreadId = useWorkspaceStore((state) => state.activeThreadId);
  const {
    frame,
    browserWorkspaceOpen,
    sidebarOpen,
    sidebarWidth,
    expandedSidebarWidth,
    rightOpen,
    rightExpanded,
    rightWidth,
    sidebarSizing,
    rightSizing,
  } = usePanelLayout();
  useMobileViewport(frame);
  const sidebar = useRef<HTMLElement>(null);
  const sidebarTrigger = useRef<HTMLButtonElement>(null);
  const [browserHeaderHost, setBrowserHeaderHost] = useState<HTMLDivElement | null>(null);
  const drawerOpen = compact && sidebarOpen;
  const preferences = usePreferences().data;
  const chatFontSize =
    preferences?.chatFontSize === "small"
      ? "12px"
      : preferences?.chatFontSize === "large"
        ? "17px"
        : undefined;
  const rowHeight =
    preferences?.density === "compact" ? "26px" : preferences?.density === "comfortable" ? "38px" : undefined;

  useLayoutEffect(() => {
    if (!drawerOpen) return;
    const drawer = sidebar.current;
    drawer?.focus({ preventScroll: true });
    return () => {
      requestAnimationFrame(() => {
        const focus = document.activeElement;
        if (focus === document.body || drawer?.contains(focus)) {
          sidebarTrigger.current?.focus({ preventScroll: true });
        }
      });
    };
  }, [drawerOpen]);

  return (
    <>
      <div
        aria-hidden="true"
        className={cn(
          styles.fallbackDragRegion,
          "pointer-events-none fixed inset-x-0 top-0 h-toolbar draggable",
        )}
      />
      <div
        ref={frame}
        className="relative flex flex-col [--app-shell-titlebar-height:var(--height-toolbar)] [--app-shell-page-header-offset:var(--app-shell-titlebar-height)] [--app-shell-page-inline-end-inset:var(--spacing)] [--sidebar-navigation-header-height:var(--height-toolbar)]"
        data-app-shell-compact-page-gutter="true"
        data-app-shell-page-surface="true"
        data-app-shell-frame="true"
        data-app-shell-application-menu-bar="false"
        data-app-shell-responsive-sidebar={compact}
        data-app-shell-sidebar-open={sidebarOpen}
        data-app-shell-trailing-sidebar-visible="false"
        data-app-shell-page-sidebar="true"
        data-app-shell-docking-peek="false"
        style={{
          "--pi-device-pixel-ratio": devicePixelRatio,
          "--app-shell-left-panel-width": `${sidebarWidth}px`,
          "--app-shell-application-menu-height": "0px",
          "--spacing-token-safe-header-left": "var(--pi-header-safe-inset, 88px)",
          "--spacing-token-safe-header-right": "0px",
          "--app-shell-root-banner-height": "0px",
          "--app-shell-trailing-sidebar-width": "0px",
          "--app-shell-right-panel-width": rightWidth,
          "--app-shell-titlebar-end-inset": rightExpanded ? "0px" : rightWidth,
          "--pi-chat-font-size": chatFontSize,
          "--pi-sidebar-row-height": rowHeight,
          width: "calc(100vw / var(--pi-window-zoom))",
          height: "calc(var(--pi-workspace-viewport-height, 100svh) / var(--pi-window-zoom))",
          zoom: "var(--pi-window-zoom)",
        }}
      >
        <div className="relative flex max-h-full min-h-0 w-full flex-1">
          <div className="relative flex min-h-0 min-w-0 flex-1">
            <div
              aria-hidden="true"
              data-app-shell-surface-backing="true"
              className="pointer-events-none absolute inset-y-0 start-(--app-shell-left-panel-width) end-0 rounded-s-xl-base bg-surface in-data-[app-shell-sidebar-open=false]:start-0 in-data-[app-shell-sidebar-open=false]:rounded-none"
            />
            {drawerOpen && (
              <button
                type="button"
                className="absolute inset-0 z-44 bg-black/35"
                data-mobile-sidebar-scrim=""
                aria-label={t`Hide sidebar`}
                tabIndex={-1}
                onClick={() => useWorkspaceStore.getState().set({ sidebarOpen: false })}
              />
            )}
            <aside
              ref={sidebar}
              tabIndex={compact ? -1 : undefined}
              aria-label={compact ? t`Chat navigation` : undefined}
              inert={!sidebarOpen}
              className="app-shell-left-panel pointer-events-auto relative z-40 w-(--app-shell-left-panel-width) shrink-0 overflow-visible"
              data-app-shell-left-panel-appearance="default"
              style={{ marginTop: compact ? undefined : "var(--app-shell-titlebar-height)" }}
              onKeyDown={(event) => {
                if (!drawerOpen || event.defaultPrevented || event.key !== "Escape") return;
                if (!event.currentTarget.contains(event.target as Node)) return;
                useWorkspaceStore.getState().set({ sidebarOpen: false });
              }}
            >
              <div className="absolute inset-0 overflow-hidden">
                <div
                  className="relative isolate flex h-full min-h-0 select-none [contain:layout_paint]"
                  style={{ width: compact ? "100%" : expandedSidebarWidth }}
                >
                  <SidebarPanel compact={compact} />
                </div>
              </div>
              {sidebarOpen && !compact ? (
                <ResizeHandle
                  edge="end"
                  label={t`Resize sidebar`}
                  controls="app-shell-sidebar"
                  sizing={sidebarSizing}
                />
              ) : null}
            </aside>
            <div
              inert={drawerOpen}
              className="contents [--app-shell-page-header-offset:0px] [--app-shell-content-fade-height:--spacing(10)]"
            >
              <Titlebar
                compact={compact}
                sidebarOpen={sidebarOpen}
                sidebarTrigger={sidebarTrigger}
                browserWorkspaceOpen={browserWorkspaceOpen}
                rightOpen={rightOpen}
                browserHeaderRef={setBrowserHeaderHost}
              />
              <div className={rightExpanded || (compact && rightOpen) ? "hidden" : "contents"}>
                {!workspaceReady ? (
                  <MainSurface body={null} composer={null} />
                ) : boardOpen ? (
                  <SessionBoard />
                ) : activeThreadId ? (
                  <ConversationPage key={activeThreadId} threadId={activeThreadId} />
                ) : (
                  <HomePage />
                )}
              </div>
              <RightPanel compact={compact} sizing={rightSizing} browserHeaderHost={compact ? null : browserHeaderHost} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
