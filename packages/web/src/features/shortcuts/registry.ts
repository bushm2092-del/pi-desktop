import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import type { Binding } from "./keys";

export type ShortcutId = "newChat" | "openFolder" | "search" | "archiveChat" | "openSettings" | "toggleSidebar";

export interface ShortcutAction {
  id: ShortcutId;
  title: MessageDescriptor;
  description: MessageDescriptor;
  defaultBinding: Binding;
}

/** 已真正实现的快捷键动作；执行逻辑见 use-global-shortcuts。 */
export const shortcutActions: readonly ShortcutAction[] = [
  { id: "newChat", title: msg`New chat`, description: msg`Start a new chat`, defaultBinding: "Mod+N" },
  { id: "openFolder", title: msg`Open folder`, description: msg`Add a local folder as a project`, defaultBinding: "Mod+O" },
  { id: "search", title: msg`Search`, description: msg`Search chats`, defaultBinding: "Mod+K" },
  { id: "archiveChat", title: msg`Archive chat`, description: msg`Archive the current chat`, defaultBinding: "Mod+Shift+A" },
  { id: "openSettings", title: msg`Open settings`, description: msg`Open the settings dialog`, defaultBinding: "Mod+," },
  {
    id: "toggleSidebar",
    title: msg`Toggle sidebar`,
    description: msg`Expand or collapse the sidebar`,
    defaultBinding: "Mod+B",
  },
];
