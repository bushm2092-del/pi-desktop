import { create } from "zustand";
import { desktopBrowser } from "@pi-desktop/browser";
import type { FileLocation } from "@pi-desktop/protocol";
import { reorderIds, type DropPosition } from "@pi-desktop/ui/lib/use-drag-reorder";
import { useWorkspaceStore } from "../workspace/store";
import { normalizeAddress } from "./browser/address";

export const minPanelRatio = 0.3;
export const maxPanelRatio = 0.7;
export const defaultPanelRatio = 0.5;

export type PanelTabKind = "terminal" | "browser";

interface TabBase {
  id: string;
  title: string;
}

export interface TerminalTab extends TabBase {
  kind: "terminal";
  threadId?: string;
  /** 在首页打开终端时使用新聊天选中的项目。 */
  projectId: string | null;
}

export interface BrowserTab extends TabBase {
  kind: "browser";
  threadId: string | null;
  space: { id: string; kind: "local" | "managed" };
  overviewOnly?: true;
  viewOrder?: number;
  favicon: string | null;
  /** 地址历史，`index` 指向当前页；空数组是新标签页。 */
  history: string[];
  index: number;
  /** 每次刷新递增，用来重新加载页面。 */
  reloadKey: number;
}

export interface FileTab extends TabBase {
  kind: "file";
  projectId: string | null;
  threadId?: string;
  messageId?: string;
  path: string;
  location?: FileLocation;
  patch?: string;
  dirty?: boolean;
}

export interface FilesTab extends TabBase {
  kind: "files";
  projectId: string | null;
  threadId?: string;
}

export interface ChangesTab extends TabBase {
  kind: "changes";
  projectId: string | null;
  threadId?: string;
}

export interface LauncherTab extends TabBase {
  kind: "launcher";
}

export interface SideChatTab extends TabBase {
  kind: "side-chat";
  threadId: string;
}

export type PanelTab = TerminalTab | BrowserTab | FileTab | FilesTab | ChangesTab | LauncherTab | SideChatTab;

interface PanelView {
  open: boolean;
  maximized: boolean;
  tabs: PanelTab[];
  activeTabId: string | null;
  terminalCount: number;
}

/** `null` 是新聊天首页。 */
type PanelOwner = string | null;

interface RightPanelState {
  panels: ReadonlyMap<PanelOwner, PanelView>;
  ratio: number;

  toggle: () => void;
  openNewTab: () => void;
  openSideChat: (owner: PanelOwner, threadId: string, fromTab?: string) => void;
  openTab: (
    kind: PanelTabKind,
    options?: { threadId?: string; projectId?: string | null; url?: string; fromTab?: string },
  ) => void;
  openBrowserOverview: () => void;
  closeBrowserOverview: () => void;
  createStandaloneBrowser: (url?: string) => void;
  addBrowserSpaceTab: () => Promise<void>;
  openBrowserSpace: (owner: PanelOwner, tabId: string) => boolean;
  openBrowserTab: (threadId: string, tabId: string, url: string, spaceId: string, userInitiated: boolean) => void;
  showBrowserTab: (threadId: string, tabId: string) => boolean;
  showBrowserPanel: (threadId: string) => void;
  openFile: (file: Omit<FileTab, "kind" | "id" | "title" | "dirty">, fromTab?: string, owner?: PanelOwner) => void;
  setFileDirty: (id: string, dirty: boolean) => void;
  openFiles: (scope: Pick<FilesTab, "projectId" | "threadId">, fromTab?: string) => void;
  openChanges: (scope: Pick<ChangesTab, "projectId" | "threadId">, fromTab?: string) => void;
  closeTab: (id: string) => void;
  /** 把 `sourceId` 标签移动到 `destinationId` 标签的前面或后面。 */
  reorderTab: (sourceId: string, destinationId: string, position: DropPosition) => void;
  retainThreads: (ids: ReadonlySet<string>) => void;
  reset: () => void;
  activateTab: (id: string) => void;
  setOpen: (open: boolean) => void;
  toggleMaximized: () => void;
  setRatio: (ratio: number) => void;
  navigate: (id: string, address: string) => boolean;
  goBack: (id: string) => void;
  goForward: (id: string) => void;
  reload: (id: string) => void;
  setBrowserMeta: (id: string, meta: { title?: string; favicon?: string | null }) => void;
}

let nextTabId = 1;
const newTabId = () => `tab-${nextTabId++}`;
const currentOwner = () => useWorkspaceStore.getState().activeThreadId;

function createLauncherTab(): LauncherTab {
  return { id: newTabId(), kind: "launcher", title: "" };
}

const emptyPanel: PanelView = {
  open: false,
  maximized: false,
  tabs: [],
  activeTabId: null,
  terminalCount: 0,
};

export function useCurrentRightPanel<T>(select: (panel: PanelView) => T) {
  const owner = useWorkspaceStore((state) => state.boardOpen ? undefined : state.activeThreadId);
  return useRightPanelStore((state) => select(owner === undefined ? emptyPanel : state.panels.get(owner) ?? emptyPanel));
}

export function isBrowserVisible(panel: PanelView | undefined): boolean {
  return !!panel?.open && panel.tabs.some((tab) => tab.id === panel.activeTabId && tab.kind === "browser");
}

export function isSessionPanelTab(tab: PanelTab): boolean {
  return tab.kind !== "browser" || !tab.overviewOnly;
}

export function getManagedBrowserSpaceId(tab: PanelTab | undefined): string | undefined {
  return tab?.kind === "browser" && tab.space.kind === "managed" ? tab.space.id : undefined;
}

function createBrowserTab(
  threadId: string | null,
  url?: string,
  id = newTabId(),
  space: BrowserTab["space"] = { id, kind: "local" },
): BrowserTab {
  const address = url === "about:blank" ? url : url ? normalizeAddress(url) : null;
  return {
    id,
    kind: "browser",
    threadId,
    space,
    title: "",
    favicon: null,
    history: address ? [address] : [],
    index: address ? 0 : -1,
    reloadKey: 0,
  };
}

function showTab(panel: PanelView, tab: PanelTab, fromTab?: string): PanelView {
  const index = panel.tabs.findIndex((item) => item.kind === "launcher" && item.id === fromTab);
  const tabs = panel.tabs.slice();
  tabs.splice(index < 0 ? tabs.length : index, index < 0 ? 0 : 1, tab);
  return { ...panel, open: true, tabs, activeTabId: tab.id };
}

function reuseTab(panel: PanelView, tab: PanelTab, fromTab?: string): PanelView {
  return {
    ...panel,
    open: true,
    activeTabId: tab.id,
    tabs: fromTab ? panel.tabs.filter((item) => item.kind !== "launcher" || item.id !== fromTab) : panel.tabs,
  };
}

export const useRightPanelStore = create<RightPanelState>((set, get) => {
  let viewSequence = 0;

  function ownerForThread(threadId?: string) {
    const owner = currentOwner();
    const isSideChatHere = get().panels.get(owner)?.tabs.some((tab) => tab.kind === "side-chat" && tab.threadId === threadId);
    return isSideChatHere ? owner : threadId ?? owner;
  }

  function markViewed(panel: PanelView, id: string | null): PanelView {
    const active = panel.tabs.find((tab) => tab.id === id);
    if (active?.kind !== "browser") return panel;
    const viewed = { ...active, viewOrder: ++viewSequence };
    return { ...panel, tabs: panel.tabs.map((tab) => tab === active ? viewed : tab) };
  }

  function updatePanel(owner: PanelOwner, update: (panel: PanelView) => PanelView) {
    set((state) => {
      const panel = state.panels.get(owner) ?? emptyPanel;
      let next = update(panel);
      if (next.open && (next.activeTabId !== panel.activeTabId || !panel.open))
        next = markViewed(next, next.activeTabId);
      return next === panel ? state : { panels: new Map(state.panels).set(owner, next) };
    });
  }

  function updateTabPanel(id: string, update: (panel: PanelView, index: number) => PanelView) {
    for (const [owner, panel] of get().panels) {
      const index = panel.tabs.findIndex((tab) => tab.id === id);
      if (index >= 0) {
        updatePanel(owner, (current) => update(current, index));
        return;
      }
    }
  }

  function updateBrowserTab(id: string, update: (tab: BrowserTab) => BrowserTab) {
    updateTabPanel(id, (panel, index) => {
      const tab = panel.tabs[index];
      if (tab.kind !== "browser") return panel;
      const tabs = panel.tabs.slice();
      tabs[index] = update(tab);
      return { ...panel, tabs };
    });
  }

  function createStandaloneBrowser(url?: string) {
    const tab: BrowserTab = { ...createBrowserTab(null, url), overviewOnly: true };
    updatePanel(null, (panel) => ({ ...panel, tabs: [...panel.tabs, tab] }));
    get().openBrowserSpace(null, tab.id);
  }

  return {
    panels: new Map(),
    ratio: defaultPanelRatio,
    toggle: () => {
      const owner = currentOwner();
      const panel = get().panels.get(owner);
      get().setOpen(!panel?.open);
    },
    openNewTab: () => updatePanel(currentOwner(), (panel) => showTab(panel, createLauncherTab())),
    openSideChat: (owner, threadId, fromTab) => {
      if (fromTab) {
        updateTabPanel(fromTab, (panel, index) => {
          if (panel.tabs[index].kind !== "launcher") return panel;
          const tabs = panel.tabs.slice();
          tabs[index] = { kind: "side-chat", id: fromTab, title: "", threadId };
          return { ...panel, tabs };
        });
        return;
      }
      if (owner === currentOwner()) useWorkspaceStore.getState().set({ browserWorkspace: null });
      updatePanel(owner, (panel) => {
        const existing = panel.tabs.find((tab) => tab.kind === "side-chat" && tab.threadId === threadId);
        return existing
          ? reuseTab(panel, existing)
          : showTab(panel, { kind: "side-chat", id: newTabId(), title: "", threadId });
      });
    },
    openTab: (kind, options = {}) => {
      const owner = ownerForThread(options.threadId);
      updatePanel(owner, (panel) => {
        if (kind === "browser") return showTab(panel, createBrowserTab(owner, options.url), options.fromTab);
        const count = panel.terminalCount + 1;
        const tab: TerminalTab = {
          id: newTabId(),
          kind,
          title: `pi ${count}`,
          threadId: owner ?? undefined,
          projectId: owner ? null : (options.projectId ?? null),
        };
        return { ...showTab(panel, tab, options.fromTab), terminalCount: count };
      });
    },
    openBrowserOverview: () =>
      useWorkspaceStore.getState().set({ browserWorkspace: "overview" }),
    closeBrowserOverview: () =>
      useWorkspaceStore.getState().set({ browserWorkspace: null }),
    createStandaloneBrowser,
    addBrowserSpaceTab: async () => {
      const view = useWorkspaceStore.getState().browserWorkspace;
      if (!view || view === "overview") return;
      const current = get().panels.get(view.owner)?.tabs.find((tab) => tab.id === view.tabId);
      if (current?.kind !== "browser") return;
      if (current.space.kind === "managed") {
        const automation = desktopBrowser()?.automation;
        if (!automation || view.owner === null) throw new Error("Browser space is unavailable");
        await automation.addPage(view.owner, current.space.id);
        return;
      }
      const tab = {
        ...createBrowserTab(view.owner),
        space: current.space,
        overviewOnly: current.overviewOnly,
      };
      updatePanel(view.owner, (panel) => ({ ...panel, tabs: [...panel.tabs, tab] }));
      get().openBrowserSpace(view.owner, tab.id);
    },
    openBrowserSpace: (owner, tabId) => {
      const tab = get().panels.get(owner)?.tabs.find((item) => item.id === tabId && item.kind === "browser");
      if (!tab) return false;
      updatePanel(owner, (panel) => markViewed(panel, tabId));
      useWorkspaceStore.getState().set({ browserWorkspace: { owner, tabId } });
      return true;
    },
    openBrowserTab: (threadId, tabId, url, spaceId, userInitiated) => {
      const view = useWorkspaceStore.getState().browserWorkspace;
      const tab = createBrowserTab(threadId, url, tabId, { id: spaceId, kind: "managed" });
      const viewedTab = view && view !== "overview" && view.owner === threadId
        ? get().panels.get(threadId)?.tabs.find((item) => item.id === view.tabId)
        : undefined;
      updatePanel(threadId, (panel) => {
        const current = panel.tabs.find(item => item.id === panel.activeTabId);
        if (!view && (userInitiated || getManagedBrowserSpaceId(current) === spaceId))
          return showTab(panel, tab);
        return { ...panel, tabs: [...panel.tabs, tab] };
      });
      if (getManagedBrowserSpaceId(viewedTab) === spaceId)
        get().openBrowserSpace(threadId, tabId);
    },
    showBrowserTab: (threadId, tabId) => {
      const tab = get().panels.get(threadId)?.tabs.find((item) => item.id === tabId && item.kind === "browser");
      if (!tab) return false;
      const view = useWorkspaceStore.getState().browserWorkspace;
      if (view && view !== "overview" && view.owner === threadId) get().openBrowserSpace(threadId, tabId);
      else if (view === null && isSessionPanelTab(tab)) updatePanel(threadId, (panel) => reuseTab(panel, tab));
      return true;
    },
    showBrowserPanel: (threadId) =>
      updatePanel(threadId, (panel) => panel.activeTabId
        ? { ...panel, open: true }
        : showTab(panel, createLauncherTab())),
    openFile: (file, fromTab, owner) =>
      updatePanel(owner === undefined ? ownerForThread(file.threadId) : owner, (panel) => {
        const existing = panel.tabs.find(
          (tab) =>
            tab.kind === "file" &&
            tab.projectId === file.projectId &&
            tab.threadId === file.threadId &&
            tab.path === file.path &&
            tab.messageId === file.messageId &&
            tab.patch === file.patch,
        );
        if (existing) {
          const reused = reuseTab(panel, existing, fromTab);
          const { location } = file;
          if (!location) return reused;
          return {
            ...reused,
            tabs: reused.tabs.map((tab) => tab === existing ? { ...existing, location: { ...location } } : tab),
          };
        }
        const tab: FileTab = {
          ...file,
          kind: "file",
          id: newTabId(),
          title: file.path.split(/[\\/]/).at(-1) || file.path,
        };
        return showTab(panel, tab, fromTab);
      }),
    openFiles: (scope, fromTab) =>
      updatePanel(scope.threadId ?? currentOwner(), (panel) => {
        const existing = panel.tabs.find(
          (tab) =>
            tab.kind === "files" && tab.projectId === scope.projectId && tab.threadId === scope.threadId,
        );
        if (existing) return reuseTab(panel, existing, fromTab);
        return showTab(panel, { kind: "files", id: newTabId(), title: "", ...scope }, fromTab);
      }),
    openChanges: (scope, fromTab) =>
      updatePanel(scope.threadId ?? currentOwner(), (panel) => {
        const existing = panel.tabs.find((tab) => tab.kind === "changes" &&
          tab.threadId === scope.threadId && tab.projectId === scope.projectId);
        if (existing) return reuseTab(panel, existing, fromTab);
        return showTab(panel, { kind: "changes", id: newTabId(), title: "", ...scope }, fromTab);
      }),
    setFileDirty: (id, dirty) =>
      updateTabPanel(id, (panel, index) => {
        const tab = panel.tabs[index];
        if (tab.kind !== "file" || Boolean(tab.dirty) === dirty) return panel;
        const tabs = panel.tabs.slice();
        tabs[index] = { ...tab, dirty };
        return { ...panel, tabs };
      }),
    reorderTab: (sourceId, destinationId, position) =>
      updateTabPanel(sourceId, (panel) => {
        const order = reorderIds(
          panel.tabs.map((tab) => tab.id),
          sourceId,
          destinationId,
          position,
        );
        const byId = new Map(panel.tabs.map((tab) => [tab.id, tab]));
        return { ...panel, tabs: order.map((id) => byId.get(id)!) };
      }),
    closeTab: (id) => {
      const view = useWorkspaceStore.getState().browserWorkspace;
      if (view && view !== "overview" && view.tabId === id) {
        const tabs = get().panels.get(view.owner)?.tabs ?? [];
        const closing = tabs.find((tab) => tab.id === id);
        const siblings = closing?.kind === "browser"
          ? tabs.filter((tab) => tab.kind === "browser" && tab.space.id === closing.space.id)
          : [];
        const index = siblings.findIndex((tab) => tab.id === id);
        const next = siblings[index + 1] ?? siblings[index - 1];
        if (next) get().openBrowserSpace(view.owner, next.id);
        else get().openBrowserOverview();
      }
      updateTabPanel(id, (panel, index) => {
        const tabs = panel.tabs.filter((tab) => tab.id !== id);
        const closing = panel.tabs[index];
        if (panel.activeTabId !== id) return { ...panel, tabs };
        const sessionTabs = tabs.filter(isSessionPanelTab);
        if (!sessionTabs.length) {
          const cleared = { ...emptyPanel, tabs, maximized: panel.maximized };
          return panel.open && closing.kind !== "launcher"
            ? showTab(cleared, createLauncherTab())
            : { ...emptyPanel, tabs };
        }
        const remaining = sessionTabs.filter((item) =>
          item.kind !== "browser" || getManagedBrowserSpaceId(item) === getManagedBrowserSpaceId(closing));
        if (!remaining.length) return showTab({ ...panel, tabs }, createLauncherTab());
        return { ...panel, tabs, activeTabId: remaining[Math.min(index, remaining.length - 1)].id };
      });
    },
    retainThreads: (ids) => {
      const view = useWorkspaceStore.getState().browserWorkspace;
      if (view && view !== "overview" && view.owner !== null && !ids.has(view.owner)) get().openBrowserOverview();
      set((state) => {
        let changed = false;
        const panels = new Map<PanelOwner, PanelView>();
        for (const [owner, panel] of state.panels) {
          if (owner !== null && !ids.has(owner)) {
            changed = true;
            continue;
          }
          const tabs = panel.tabs.filter((tab) => tab.kind !== "side-chat" || ids.has(tab.threadId));
          if (tabs.length === panel.tabs.length) {
            panels.set(owner, panel);
            continue;
          }
          changed = true;
          const active = tabs.find((tab) => tab.id === panel.activeTabId) ?? tabs.find(isSessionPanelTab);
          panels.set(owner, { ...panel, tabs, activeTabId: active?.id ?? null, open: panel.open && Boolean(active) });
        }
        return changed ? { panels } : state;
      });
    },
    reset: () => {
      get().closeBrowserOverview();
      set({ panels: new Map() });
    },
    activateTab: (id) => updateTabPanel(id, (panel) => ({ ...panel, open: true, activeTabId: id })),
    setOpen: (open) =>
      updatePanel(currentOwner(), (panel) =>
        open && !panel.activeTabId
          ? showTab(panel, createLauncherTab())
          : { ...panel, open, maximized: open && panel.maximized },
      ),
    toggleMaximized: () =>
      updatePanel(currentOwner(), (panel) => ({ ...panel, maximized: !panel.maximized })),
    setRatio: (ratio) => set({ ratio: Math.min(maxPanelRatio, Math.max(minPanelRatio, ratio)) }),
    navigate: (id, address) => {
      const url = normalizeAddress(address);
      if (!url) return false;
      updateBrowserTab(id, (tab) => {
        if (tab.history[tab.index] === url) return { ...tab, reloadKey: tab.reloadKey + 1 };
        const history = [...tab.history.slice(0, tab.index + 1), url];
        return { ...tab, history, index: history.length - 1, title: new URL(url).hostname, favicon: null };
      });
      return true;
    },
    goBack: (id) => updateBrowserTab(id, (tab) => ({ ...tab, index: Math.max(0, tab.index - 1) })),
    goForward: (id) =>
      updateBrowserTab(id, (tab) => ({
        ...tab,
        index: Math.min(tab.history.length - 1, tab.index + 1),
      })),
    reload: (id) => updateBrowserTab(id, (tab) => ({ ...tab, reloadKey: tab.reloadKey + 1 })),
    setBrowserMeta: (id, meta) =>
      updateBrowserTab(id, (tab) => ({
        ...tab,
        title: meta.title ?? tab.title,
        favicon: meta.favicon === undefined ? tab.favicon : meta.favicon,
      })),
  };
});
