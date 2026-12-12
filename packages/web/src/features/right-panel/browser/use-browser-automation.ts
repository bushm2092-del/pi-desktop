import { desktopBrowser } from "@pi-desktop/browser";
import type {
  BrowserPanelCommand,
  BrowserPanelEvent,
} from "@pi-desktop/platform/desktop";
import { useEffect, useLayoutEffect } from "react";
import { flushSync } from "react-dom";
import { useWorkspaceStore } from "@/features/workspace/store";
import { useRightPanelStore } from "../store";
import { useBrowserAgentStore } from "./browser-agent-store";

type FocusCommand = Extract<BrowserPanelCommand, { type: "focus" }>;

function focusBrowser(command: FocusCommand) {
  const panel = useRightPanelStore.getState().panels.get(command.threadId);
  if (panel?.tabs.some((tab) => tab.kind === "browser" && tab.id === command.tabId)) {
    const guest = document.querySelector<Electron.WebviewTag>(
      `[data-app-shell-tab-panel-controller="right"][data-tab-id="${CSS.escape(command.tabId)}"]:not([hidden]) webview`,
    );
    if (guest?.getWebContentsId() === command.guestId) {
      guest.focus();
      return { visible: true };
    }
  }
  return { visible: false, error: "The browser tab is no longer available for keyboard input" };
}

function processCommand(command: BrowserPanelCommand) {
  const panel = useRightPanelStore.getState();
  switch (command.type) {
    case "focus":
      return focusBrowser(command);
    case "open":
      panel.openBrowserTab(command.threadId, command.tabId, command.url, command.spaceId, command.userInitiated);
      break;
    case "show": {
      const focused = document.activeElement;
      const focusedTab = focused?.closest<HTMLElement>("[data-browser-page][data-tab-id]");
      if (!panel.showBrowserTab(command.threadId, command.tabId))
        return { visible: false, error: "The browser tab was closed" };
      if (focused instanceof HTMLElement && focusedTab && focusedTab.dataset.tabId !== command.tabId)
        focused.blur();
      break;
    }
    case "close":
      if (
        panel.panels
          .get(command.threadId)
          ?.tabs.some((tab) => tab.id === command.tabId && tab.kind === "browser")
      ) {
        panel.closeTab(command.tabId);
      }
      break;
    case "showPanel":
      panel.showBrowserPanel(command.threadId);
      break;
  }
  const { activeThreadId, browserWorkspace } = useWorkspaceStore.getState();
  if (browserWorkspace === "overview") return { visible: false };
  return { visible: (browserWorkspace ? browserWorkspace.owner : activeThreadId) === command.threadId };
}

export function useBrowserAutomation(threadId: string | null, activeTabId: string | null) {
  const bridge = desktopBrowser()?.automation;

  useEffect(() => {
    if (!bridge) return;
    const onCommand = bridge.onCommand((id, command) => {
      const reply = flushSync(() => processCommand(command));
      bridge.reply(id, reply);
    });
    const onEvent = bridge.onEvent((event: BrowserPanelEvent) => useBrowserAgentStore.getState().apply(event));
    return () => {
      onCommand();
      onEvent();
    };
  }, [bridge]);

  useLayoutEffect(() => {
    bridge?.setView(threadId, activeTabId);
  }, [bridge, threadId, activeTabId]);

  const busyTabId = useBrowserAgentStore(
    (store) => [...store.workspaces.values()].find((state) => state.threadId === threadId && state.operation)?.tabId,
  );
  return { busyTabId };
}
