import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Thread } from "@pi-desktop/protocol";
import { reorderIds, type DropPosition } from "@pi-desktop/ui/lib/use-drag-reorder";
import { useRpc } from "../rpc/rpc-provider";
import { threadsKey } from "./queries";

export function useThreadOrder() {
  const rpc = useRpc();
  const cache = useQueryClient();
  return useMutation({
    scope: { id: "thread-order" },
    mutationFn: async ({
      sourceId,
      destinationId,
      position,
      nested,
    }: {
      sourceId: string;
      destinationId: string;
      position: DropPosition;
      nested: boolean;
    }) => {
      const threads = cache.getQueryData<Thread[]>(threadsKey) ?? [];
      const source = threads.find(({ id }) => id === sourceId);
      const destination = threads.find(({ id }) => id === destinationId);
      if (!source || !destination || source === destination || source.archived || destination.archived)
        return;
      const sameGroup = nested
        ? source.projectId === destination.projectId
        : source.pinned === destination.pinned &&
          (source.pinned || (source.projectId === null && destination.projectId === null));
      if (!sameGroup) return;
      const ids = reorderIds(
        threads.map(({ id }) => id),
        sourceId,
        destinationId,
        position,
      );
      const byId = new Map(threads.map((thread) => [thread.id, thread]));
      cache.setQueryData(threadsKey, ids.map((id) => byId.get(id)!));
      await rpc.request("threads.reorder", { ids });
    },
    onSettled: () => cache.invalidateQueries({ queryKey: threadsKey }),
  });
}
