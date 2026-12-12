import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { DraftReference } from "./input/composer-document";

interface ComposerOptions {
  references: Record<string, DraftReference[]>;
  setReferences(key: string, files: DraftReference[]): void;
}

export const useComposerOptions = create<ComposerOptions>()(
  persist(
    (set) => ({
      references: {},
      setReferences: (key, files) =>
        set(({ references }) => ({ references: { ...references, [key]: files } })),
    }),
    {
      name: "pi-composer-options",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ references }) => ({ references }),
      merge: (persisted, current) => {
        const stored = persisted as
          { references?: Record<string, (string | DraftReference)[]> } | undefined;
        if (!stored?.references) return current;
        return {
          ...current,
          references: Object.fromEntries(
            Object.entries(stored.references).map(([key, files]) => [
              key,
              files.map((file) => (typeof file === "string" ? { path: file, offset: 0 } : file)),
            ]),
          ),
        };
      },
    },
  ),
);
