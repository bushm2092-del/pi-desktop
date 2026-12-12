import { useEffect, type RefObject } from "react";
import { create } from "zustand";
import type { ConversationQuote } from "@pi-desktop/protocol";
import { useWorkspaceStore } from "../../workspace/store";

const useTarget = create<{ threadId?: string; entryId?: string }>(() => ({}));

export function showQuoteSource({ threadId, entryId }: ConversationQuote) {
  if (!entryId) return;
  if (!document.querySelector(`[data-thread-composer="${CSS.escape(threadId)}"]`)) {
    useWorkspaceStore.getState().openThread(threadId);
  }
  useTarget.setState({ threadId, entryId });
}

export function useQuoteNavigation(
  threadId: string,
  viewport: RefObject<HTMLElement | null>,
  rows: { id: string; entryId?: string; replyEntryId?: string; reply?: { entryId?: string } }[],
  jumpTo: (id: string) => void,
) {
  const target = useTarget((state) => (state.threadId === threadId ? state : undefined));
  useEffect(() => {
    const root = viewport.current;
    const id = target?.entryId;
    if (!root || !id) return;
    const row = rows.find(
      (item) => item.entryId === id || item.replyEntryId === id || item.reply?.entryId === id,
    );
    const finish = () => useTarget.setState({ threadId: undefined, entryId: undefined });
    if (!row) return finish();
    const reveal = () => {
      const node = root.querySelector<HTMLElement>(`[data-entry-id="${CSS.escape(id)}"]`);
      if (!node) return false;
      node.scrollIntoView({ block: "center" });
      node.animate(
        [{ backgroundColor: "var(--color-background-secondary-soft)" }, { backgroundColor: "transparent" }],
        1200,
      );
      finish();
      return true;
    };
    if (reveal()) return;
    const observer = new MutationObserver(reveal);
    observer.observe(root, { childList: true, subtree: true });
    jumpTo(row.id);
    const timer = window.setTimeout(finish, 5000);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [target, viewport, rows, jumpTo]);
}
