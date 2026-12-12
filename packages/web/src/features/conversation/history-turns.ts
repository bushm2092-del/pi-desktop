import { useQuery } from "@tanstack/react-query";
import type { Message } from "@pi-desktop/protocol";
import { useRpc } from "../rpc/rpc-provider";
import { messagesKey, PAGE_SIZE, type HistoryPage } from "./messages";

export function groupTurns(messages: readonly Message[]) {
  const turns: { id: string; entryId?: string; lastAt: number; first: Message; reply?: Message }[] = [];
  for (const message of messages) {
    const last = turns.at(-1);
    if (!last || message.role !== "assistant" || last.first.role !== "user" || last.reply) {
      turns.push({ id: message.id, entryId: message.entryId, lastAt: message.createdAt, first: message });
    } else {
      last.reply = message;
      last.lastAt = message.createdAt;
    }
  }
  return turns;
}

export function useEarlierTurns(threadId: string, earlier: HistoryPage["earlier"], index: number) {
  const rpc = useRpc();
  const start = Math.floor(index / PAGE_SIZE) * PAGE_SIZE;
  const from = earlier[start].entryId;
  const limit = Math.min(PAGE_SIZE, earlier.length - start);
  const last = earlier[start + limit - 1];
  return useQuery({
    queryKey: [...messagesKey(threadId), "page", from, last.replyEntryId ?? last.entryId, limit],
    queryFn: async () =>
      groupTurns((await rpc.request("threads.history", { threadId, from, limit })).messages),
    staleTime: Infinity,
    gcTime: 60_000,
  });
}
