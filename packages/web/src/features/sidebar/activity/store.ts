import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SidebarActivityState {
  focused: boolean;
  showPriority: boolean;
  showPinned: boolean;
  toggleFocused: () => void;
  setShowPriority: (show: boolean) => void;
  setShowPinned: (show: boolean) => void;
}

export const useSidebarActivity = create<SidebarActivityState>()(
  persist(
    (set) => ({
      focused: false,
      showPriority: true,
      showPinned: false,
      toggleFocused: () => set(({ focused }) => ({ focused: !focused })),
      setShowPriority: (showPriority) => set({ showPriority }),
      setShowPinned: (showPinned) => set({ showPinned }),
    }),
    {
      name: "pi-desktop.sidebar-activity",
      partialize: ({ focused, showPriority, showPinned }) => ({ focused, showPriority, showPinned }),
    },
  ),
);
