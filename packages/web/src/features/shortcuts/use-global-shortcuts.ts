import { useEffect } from "react";
import { useUpdateThread } from "../threads/queries";
import { useWorkspaceStore } from "../workspace/store";
import { bindingFromEvent } from "./keys";
import { shortcutActions, type ShortcutId } from "./registry";
import { resolveBinding, useShortcutStore } from "./store";

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/** 注册全局快捷键；输入法组合期间不触发，录制快捷键时让位给录制器。 */
export function useGlobalShortcuts() {
  const updateThread = useUpdateThread();
  const mutateThread = updateThread.mutate;

  useEffect(() => {
    const run: Record<ShortcutId, () => void> = {
      newChat: () => useWorkspaceStore.getState().startNewChat(),
      openFolder: () => useWorkspaceStore.getState().set({ createProjectOpen: true }),
      search: () => useWorkspaceStore.getState().set({ searchOpen: true }),
      openSettings: () => useWorkspaceStore.getState().set({ settingsOpen: true }),
      toggleSidebar: () => useWorkspaceStore.getState().toggleSidebar(),
      archiveChat: () => {
        const { activeThreadId, goHome } = useWorkspaceStore.getState();
        if (activeThreadId) mutateThread({ id: activeThreadId, archived: true }, { onSuccess: goHome });
      },
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229 || event.defaultPrevented) return;
      if (document.querySelector("[data-shortcut-recording]")) return;
      const binding = bindingFromEvent(event);
      if (!binding) return;
      // 输入框内只响应带 ⌘/Ctrl 的组合。
      if (isEditable(event.target) && !binding.split("+").includes("Mod")) return;
      const { overrides } = useShortcutStore.getState();
      const action = shortcutActions.find(({ id }) => resolveBinding(overrides, id) === binding);
      if (!action) return;
      event.preventDefault();
      if (action.id === "toggleSidebar" && event.repeat) return;
      run[action.id]();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mutateThread]);
}
