import type { Project, Thread } from "@pi-desktop/protocol";
import type { BrowserControlState } from "@pi-desktop/platform/desktop";
import type { BrowserTab, PanelTab } from "../../store";

interface SpacePanel {
  tabs: PanelTab[];
  activeTabId: string | null;
}

export interface BrowserSpace {
  id: string;
  page: BrowserTab;
  pageCount: number;
  state: BrowserControlState | undefined;
  selected: boolean;
}

export interface BrowserSpaceSession {
  id: string | null;
  thread: Thread | undefined;
  spaces: BrowserSpace[];
}

export function groupBrowserSpaces(
  panels: ReadonlyMap<string | null, SpacePanel>,
  states: ReadonlyMap<string, BrowserControlState>,
  threads: readonly Thread[],
  projects: readonly Project[],
  currentThreadId: string | null,
) {
  const byThread = new Map(threads.map((thread) => [thread.id, thread]));
  const byProject = new Map(projects.map((project) => [project.id, project]));
  const groups = new Map<
    string,
    { key: string; project: Project | undefined; knownUnassigned: boolean; sessions: BrowserSpaceSession[] }
  >();
  const orderedPanels = [...panels].sort(
    ([left], [right]) =>
      Number(right === currentThreadId) - Number(left === currentThreadId) ||
      (byThread.get(right ?? "")?.updatedAt ?? 0) - (byThread.get(left ?? "")?.updatedAt ?? 0),
  );
  let count = 0;

  for (const [owner, panel] of orderedPanels) {
    const bySpace = new Map<string, BrowserTab[]>();
    for (const tab of panel.tabs) {
      if (tab.kind !== "browser") continue;
      const tabs = bySpace.get(tab.space.id);
      if (tabs) tabs.push(tab);
      else bySpace.set(tab.space.id, [tab]);
    }
    if (!bySpace.size) continue;

    const thread = owner === null ? undefined : byThread.get(owner);
    const projectId = thread?.projectId;
    const knownUnassigned = owner === null || projectId === null;
    const key = projectId ? `project:${projectId}` : knownUnassigned ? "unassigned" : "unknown";
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        project: projectId ? byProject.get(projectId) : undefined,
        knownUnassigned,
        sessions: [],
      };
      groups.set(key, group);
    }
    const spaces: BrowserSpace[] = [];
    for (const [id, tabs] of bySpace) {
      const state = tabs[0].space.kind === "managed" ? states.get(id) : undefined;
      const viewed = tabs.reduce<BrowserTab | undefined>(
        (latest, tab) => ((tab.viewOrder ?? 0) > (latest?.viewOrder ?? 0) ? tab : latest),
        undefined,
      );
      spaces.push({
        id,
        page: viewed ?? tabs.find((tab) => tab.id === state?.tabId) ?? tabs[0],
        pageCount: tabs.length,
        state,
        selected: owner === currentThreadId && tabs.some((tab) => tab.id === panel.activeTabId),
      });
    }
    count += spaces.length;
    group.sessions.push({ id: owner, thread, spaces });
  }
  return { groups: [...groups.values()], count };
}
