import type { StateCreator } from "zustand";

export const BOARD = Symbol("session-board");
type Destination = string | null | typeof BOARD;
function currentView(state: WorkspaceNavigation): Destination {
  return state.boardOpen ? BOARD : state.activeThreadId;
}
function show(destination: Destination) {
  return { boardOpen: destination === BOARD, activeThreadId: destination === BOARD ? null : destination };
}

export interface WorkspaceNavigation {
  activeThreadId: string | null;
  boardOpen: boolean;
  openBoard: () => void;
  backHistory: Destination[];
  forwardHistory: Destination[];
  openThread: (id: string) => void;
  goHome: () => void;
  goBack: () => void;
  goForward: () => void;
  retainThreads: (ids: ReadonlySet<string>) => void;
}

function visit(state: WorkspaceNavigation, destination: Destination): Partial<WorkspaceNavigation> {
  if (currentView(state) === destination) return state;
  return {
    ...show(destination),
    backHistory: [...state.backHistory, currentView(state)],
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
  boardOpen: false,
  openBoard: () => set((state) => visit(state, BOARD)),
  backHistory: [],
  forwardHistory: [],
  openThread: (id) => set((state) => visit(state, id)),
  goHome: () => set((state) => visit(state, null)),
  goBack: () =>
    set((state) => {
      const previous = state.backHistory.at(-1);
      if (previous === undefined) return state;
      return {
        ...show(previous),
        backHistory: state.backHistory.slice(0, -1),
        forwardHistory: [...state.forwardHistory, currentView(state)],
      };
    }),
  goForward: () =>
    set((state) => {
      const next = state.forwardHistory.at(-1);
      if (next === undefined) return state;
      return {
        ...show(next),
        backHistory: [...state.backHistory, currentView(state)],
        forwardHistory: state.forwardHistory.slice(0, -1),
      };
    }),
  retainThreads: (ids) =>
    set((state) => {
      const available = (id: Destination) => id === BOARD || id === null || ids.has(id);
      const activeThreadId = available(state.activeThreadId) ? state.activeThreadId : null;
      const backHistory = pruneHistory(
        state.backHistory,
        state.boardOpen ? BOARD : activeThreadId,
        available,
      );
      const forwardHistory = pruneHistory(
        state.forwardHistory,
        state.boardOpen ? BOARD : activeThreadId,
        available,
      );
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
