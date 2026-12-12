import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Binding } from "./keys";
import { shortcutActions, type ShortcutId } from "./registry";

interface ShortcutState {
  /** 用户改过的绑定；null 表示已清除。未出现的动作使用默认键。 */
  overrides: Partial<Record<ShortcutId, Binding | null>>;
  setBinding: (id: ShortcutId, binding: Binding | null) => void;
  reset: (id: ShortcutId) => void;
}

export const useShortcutStore = create<ShortcutState>()(
  persist(
    (set) => ({
      overrides: {},
      setBinding: (id, binding) => set((state) => ({ overrides: { ...state.overrides, [id]: binding } })),
      reset: (id) =>
        set((state) => {
          const { [id]: _removed, ...rest } = state.overrides;
          return { overrides: rest };
        }),
    }),
    { name: "pi-desktop.shortcuts", storage: createJSONStorage(() => localStorage) },
  ),
);

export function resolveBinding(overrides: ShortcutState["overrides"], id: ShortcutId): Binding | null {
  const override = overrides[id];
  if (override !== undefined) return override;
  const binding = shortcutActions.find((action) => action.id === id)?.defaultBinding ?? null;
  // 已保存的自定义绑定优先于默认绑定，包括升级后新增的默认键。
  return Object.values(overrides).includes(binding) ? null : binding;
}

/** 找出已占用该绑定的其他动作。 */
export function findConflict(overrides: ShortcutState["overrides"], id: ShortcutId, binding: Binding) {
  return shortcutActions.find(
    (action) => action.id !== id && resolveBinding(overrides, action.id) === binding,
  );
}
