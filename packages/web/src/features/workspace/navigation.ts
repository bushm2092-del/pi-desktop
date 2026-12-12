import type { StateCreator } from "zustand";

type Destination = string | null;

export interface WorkspaceNavigation {
  activeThreadId: Destination;
  backHistory: Destination[];
  forwardHistory: Destination[];
  openThread: (id: string) => void;
  goHome: () => void;
  goBack: () => void;
  goForward: () => void;
  retainThreads: (ids: ReadonlySet<string>) => void;
}

function visit(state: WorkspaceNavigation, destination: Destination) {
  if (state.activeThreadId === destination) return state;
  return {
    activeThreadId: destination,
    backHistory: [...state.backHistory, state.activeThreadId],
    forwardHistory: [],
  };
}

function pruneHistory(history: Destination[], current: Destination, available: (id: Destination) => boolean) {
  const remaining = history.filter(available);
  const adjacent = [...remaining.slice(1), current];
  const pruned = remaining.filter((destination, index) => destination !== adjacent[index]);
  return pruned.length === history.length ? history : pruned;
}

export const createWorkspaceNavigation: StateCreator<WorkspaceNavigation> = (set) => ({
  activeThreadId: null,
  backHistory: [],
  forwardHistory: [],
  openThread: (id) => set((state) => visit(state, id)),
  goHome: () => set((state) => visit(state, null)),
  goBack: () =>
    set((state) => {
      const previous = state.backHistory.at(-1);
      if (previous === undefined) return state;
      return {
        activeThreadId: previous,
        backHistory: state.backHistory.slice(0, -1),
        forwardHistory: [...state.forwardHistory, state.activeThreadId],
      };
    }),
  goForward: () =>
    set((state) => {
      const next = state.forwardHistory.at(-1);
      if (next === undefined) return state;
      return {
        activeThreadId: next,
        backHistory: [...state.backHistory, state.activeThreadId],
        forwardHistory: state.forwardHistory.slice(0, -1),
      };
    }),
  retainThreads: (ids) =>
    set((state) => {
      const available = (id: Destination) => id === null || ids.has(id);
      const activeThreadId = available(state.activeThreadId) ? state.activeThreadId : null;
      const backHistory = pruneHistory(state.backHistory, activeThreadId, available);
      const forwardHistory = pruneHistory(state.forwardHistory, activeThreadId, available);
      if (
        activeThreadId === state.activeThreadId &&
        backHistory === state.backHistory &&
        forwardHistory === state.forwardHistory
      ) {
        return state;
      }
      return { activeThreadId, backHistory, forwardHistory };
    }),
});
