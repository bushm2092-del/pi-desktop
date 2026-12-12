import { create } from "zustand";
import { persist } from "zustand/middleware";

export const defaultSidebarWidth = 290;
export const minSidebarWidth = 220;
export const maxSidebarWidth = 480;

interface SidebarWidthState {
  width: number;
  setWidth: (width: number) => void;
}

export const useSidebarWidth = create<SidebarWidthState>()(
  persist((set) => ({ width: defaultSidebarWidth, setWidth: (width) => set({ width }) }), {
    name: "pi-desktop.sidebar-width",
    partialize: ({ width }) => ({ width }),
    merge: (saved, current) => {
      const width = (saved as Partial<SidebarWidthState> | undefined)?.width;
      return typeof width === "number" && width >= minSidebarWidth && width <= maxSidebarWidth
        ? { ...current, width }
        : current;
    },
  }),
);
