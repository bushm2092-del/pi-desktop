import type { Thread } from "@pi-desktop/protocol";
import { useUpdateThread } from "./queries";

export function useThreadStatusActions({ id, pinned }: Pick<Thread, "id" | "pinned">) {
  const { mutate, isPending, error } = useUpdateThread();

  return {
    isPending,
    error,
    togglePin: (onSuccess?: () => void) => mutate({ id, pinned: !pinned }, { onSuccess }),
    archive: (onSuccess?: () => void) => mutate({ id, archived: true }, { onSuccess }),
  };
}
