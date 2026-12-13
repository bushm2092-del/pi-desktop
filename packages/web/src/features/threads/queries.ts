import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ReviewConfig, BoardColumn, MethodParams, MethodResult } from "@pi-desktop/protocol";
import { useRpc } from "../rpc/rpc-provider";

export const threadsKey = ["threads"] as const;
export type ListedThread = MethodResult<"threads.list">[number];

export function useThreads() {
  const rpc = useRpc();
  return useQuery({ queryKey: threadsKey, queryFn: () => rpc.request("threads.list", {}) });
}

export function useCreateThread(boardColumn?: BoardColumn, review?: ReviewConfig) {
  const rpc = useRpc();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (projectId: string | null) => rpc.request("threads.create", { projectId, boardColumn, review }),
    onSuccess: (thread) => {
      queryClient.setQueryData<ListedThread[]>(threadsKey, (list = []) => [
        thread,
        ...list.filter((item) => item.id !== thread.id),
      ]);
    },
  });
}

export function useUpdateThread() {
  const rpc = useRpc();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: MethodParams<"threads.update">) => rpc.request("threads.update", params),
    onSuccess: (thread) => {
      queryClient.setQueryData<ListedThread[]>(threadsKey, (list = []) =>
        list.map((item) => (item.id === thread.id ? { ...thread, running: item.running } : item)),
      );
    },
  });
}
