import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRpc } from "../rpc/rpc-provider";
import { messagesKey, useMessages } from "./messages";

// Only aggregate views need the entire branch. Keep their live suffix in sync.
export function useFullMessages(threadId: string, enabled: boolean) {
  const rpc = useRpc();
  const tail = useMessages(threadId, enabled);
  const boundary = tail.data?.earlier.at(-1)?.entryId;
  const full = useQuery({
    queryKey: [...messagesKey(threadId), "full", boundary],
    queryFn: () => rpc.request("threads.messages", { threadId }),
    enabled: enabled && !!boundary,
  });
  const data = useMemo(() => {
    if (!boundary) return tail.data?.messages;
    if (!full.data || !tail.data) return undefined;
    const first = tail.data.messages[0];
    const index = full.data.findIndex((message) => message.id === first?.id);
    return index < 0 ? full.data : full.data.slice(0, index).concat(tail.data.messages);
  }, [boundary, full.data, tail.data]);
  return {
    data,
    isPending: tail.isPending || (!!boundary && full.isPending),
    isFetching: tail.isFetching || full.isFetching,
    error: tail.error ?? full.error,
    refetch: () => Promise.all([tail.refetch(), boundary && full.refetch()]),
  };
}
