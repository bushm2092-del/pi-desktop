import type { HistoryPage } from "../messages";

// Pi keeps entry IDs when forking. Older turns can be represented by summaries.
export function afterBranchPoint(history: HistoryPage, entryId: string) {
  const index = history.messages.findIndex((message) => message.entryId === entryId);
  if (index >= 0) return { earlier: [], messages: history.messages.slice(index + 1) };
  const turn = history.earlier.findIndex((row) => row.entryId === entryId || row.replyEntryId === entryId);
  if (turn >= 0) return { earlier: history.earlier.slice(turn + 1), messages: history.messages };
}
