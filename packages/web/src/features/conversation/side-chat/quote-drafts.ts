import { create } from "zustand";
import { persist } from "zustand/middleware";
import { maxConversationQuotes, splitConversationQuotes, type ConversationQuote } from "@pi-desktop/protocol";
import { useWorkspaceStore } from "../../workspace/store";

export const emptyQuotes: ConversationQuote[] = [];

export const useQuoteDrafts = create(persist<{
  drafts: Record<string, ConversationQuote[]>;
  add(threadId: string, quote: ConversationQuote): boolean;
  remove(threadId: string, quotes: readonly ConversationQuote[]): void;
}>((set, get) => ({
  drafts: {},
  add(threadId, quote) {
    const current = get().drafts[threadId] ?? emptyQuotes;
    if (current.some(({ threadId, entryId, text }) =>
      threadId === quote.threadId && entryId === quote.entryId && text === quote.text)) return true;
    if (current.length >= maxConversationQuotes) return false;
    set(({ drafts }) => ({ drafts: { ...drafts, [threadId]: [...current, quote] } }));
    return true;
  },
  remove(threadId, quotes) {
    set(({ drafts }) => {
      const next = { ...drafts };
      const kept = (drafts[threadId] ?? emptyQuotes).filter((item) => !quotes.includes(item));
      if (kept.length) next[threadId] = kept;
      else delete next[threadId];
      return { drafts: next };
    });
  },
}), { name: "pi-conversation-quote-drafts" }));

export function restoreConversationDraft(threadId: string, source: string) {
  const { text, quotes } = splitConversationQuotes(source);
  useQuoteDrafts.setState(({ drafts }) => ({ drafts: { ...drafts, [threadId]: quotes } }));
  useWorkspaceStore.getState().setDraft(threadId, text);
}
