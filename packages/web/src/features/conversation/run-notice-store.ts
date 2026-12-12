import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface RunNotice {
  id: string;
  threadId: string;
  status: "done" | "failed";
  time: number;
  read: boolean;
  workspaceKey?: string | null;
}

interface RunNotices {
  items: RunNotice[];
  add(item: Omit<RunNotice, "read">): void;
  clear(workspaceKey?: string | null): void;
}

export const useRunNotices = create<RunNotices>()(
  persist(
    (set) => ({
      items: [],
      add: (item) =>
        set(({ items }) => ({
          items: [
            { ...item, read: false },
            ...items.filter(
              (notice) =>
                notice.id !== item.id || (notice.workspaceKey ?? null) !== (item.workspaceKey ?? null),
            ),
          ].slice(0, 100),
        })),
      clear: (workspaceKey) =>
        set(({ items }) => ({
          items:
            workspaceKey === undefined
              ? []
              : items.filter((item) => (item.workspaceKey ?? null) !== workspaceKey),
        })),
    }),
    {
      name: "pi-run-notices",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
