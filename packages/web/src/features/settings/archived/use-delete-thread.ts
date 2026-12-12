import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Thread } from "@pi-desktop/protocol";
import { useRpc } from "../../rpc/rpc-provider";
import { threadsKey } from "../../threads/queries";

/** 删除会话索引和对应的 Pi 会话文件。 */
export function useDeleteThread() {
  const rpc = useRpc();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => rpc.request("threads.delete", { id }),
    onSuccess: (_result, id) => {
      queryClient.setQueryData<Thread[]>(threadsKey, (list = []) => list.filter((item) => item.id !== id));
    },
  });
}
