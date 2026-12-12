import { useLingui } from "@lingui/react/macro";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Message } from "@pi-desktop/protocol";
import { useRpc } from "../rpc/rpc-provider";
import { threadsKey } from "../threads/queries";
import { useWorkspaceStore } from "../workspace/store";
import { trackLocalRun } from "./run-notifications";

export function useMessageCommand(message: Message, onSuccess?: () => void) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const openThread = useWorkspaceStore((state) => state.openThread);

  return useMutation({
    mutationFn: async ({ fork, text }: { fork?: boolean; text?: string }) => {
      if (!message.entryId) throw new Error(t`The message has not been saved yet`);
      const params = { threadId: message.threadId, entryId: message.entryId };
      if (fork) return rpc.request("threads.fork", params);
      const result = await rpc.request("chat.regenerate", {
        ...params,
        text,
      });
      if (!result) return null;
      const { thread, assistantMessage } = result;
      trackLocalRun(thread.id, assistantMessage.id);
      return thread;
    },
    onSuccess: async (thread) => {
      if (!thread) return;
      onSuccess?.();
      await cache.invalidateQueries({ queryKey: threadsKey });
      openThread(thread.id);
    },
  });
}
