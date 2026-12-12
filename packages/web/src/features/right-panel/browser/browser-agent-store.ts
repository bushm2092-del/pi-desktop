import type { BrowserAgentCursor, BrowserControlState, BrowserPanelEvent } from "@pi-desktop/platform/desktop";
import { create } from "zustand";

export type AgentCursorState = {
  browserId: string;
  operation: BrowserAgentCursor["operation"];
  /** 最近一次鼠标位置；操作结束后保留，下一次操作从这里继续。 */
  point?: { x: number; y: number };
  pressed: boolean;
  active: boolean;
};

interface BrowserAgentStore {
  /** 浏览器工作区的控制状态，键是 browserId。 */
  workspaces: ReadonlyMap<string, BrowserControlState>;
  /** 标签页共享给了哪个工作区；未共享为 undefined。 */
  tabs: ReadonlyMap<string, string | undefined>;
  cursors: ReadonlyMap<string, AgentCursorState>;
  apply(event: BrowserPanelEvent): void;
}

/** 桌面端主进程推送的 Agent 浏览器状态：控制权、共享关系和页面里的光标。 */
export const useBrowserAgentStore = create<BrowserAgentStore>((set) => ({
  workspaces: new Map(),
  tabs: new Map(),
  cursors: new Map(),
  apply: (event) =>
    set((store) => {
      switch (event.type) {
        case "state":
          return { workspaces: new Map(store.workspaces).set(event.state.browserId, event.state) };
        case "tab":
          return { tabs: new Map(store.tabs).set(event.tabId, event.browserId) };
        case "cursor": {
          const previous = store.cursors.get(event.tabId);
          const { cursor } = event;
          if (!cursor && !previous) return {};
          const next: AgentCursorState = cursor
            ? { ...cursor, point: cursor.point ?? previous?.point, active: true }
            : { ...previous!, pressed: false, active: false };
          return { cursors: new Map(store.cursors).set(event.tabId, next) };
        }
      }
    }),
}));
