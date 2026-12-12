import { useLingui } from "@lingui/react/macro";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ConversationQuote, Thread } from "@pi-desktop/protocol";
import { toast } from "@pi-desktop/ui/components/toast";
import { errorMessage } from "@/i18n/error-message";
import { useRemoteHosts } from "../../remote/remote-hosts";
import { useRightPanelStore } from "../../right-panel/store";
import { useRpc } from "../../rpc/rpc-provider";
import { threadsKey, type ListedThread } from "../../threads/queries";
import { addQuote, initializeSideQuote } from "./quote-drafts";
import type { ConversationSelection } from "./selection";

export function useSideChat(thread: Thread | undefined, panelOwner?: string | null) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const allowed = Boolean(thread && !thread.archived);
  const create = useMutation({
    mutationFn: async ({ source, quote }: { source: Thread; quote?: ConversationQuote }) => {
      const revision = useRemoteHosts.getState().revision;
      const child = await rpc.request("threads.createSideChat", {
        threadId: source.id,
        entryId: quote?.entryId,
      });
      if (revision !== useRemoteHosts.getState().revision) return;
      cache.setQueryData<ListedThread[]>(threadsKey, (list = []) => [
        child,
        ...list.filter(({ id }) => id !== child.id),
      ]);
      if (quote) initializeSideQuote(child.id, child.projectId, quote);
      useRightPanelStore.getState().openSideChat(panelOwner === undefined ? source.id : panelOwner, child.id);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const toQuote = (source: Thread, selection: ConversationSelection): ConversationQuote => ({
    threadId: source.id,
    entryId: selection.entryId,
    title: source.title.slice(0, 512) || t`Chat`,
    text: selection.text,
    role: selection.role,
  });

  function insert(quote: ConversationQuote, destination: string) {
    const result = addQuote(quote, destination);
    if (result === "full") toast.error(t`A message can reference up to eight conversation excerpts`);
    if (result === "unavailable") toast.error(t`The active editor does not support inline references`);
  }

  return {
    allowed,
    pending: create.isPending,
    add(selection: ConversationSelection) {
      if (!thread || thread.archived) return;
      insert(toQuote(thread, selection), thread.id);
    },
    create(selection?: ConversationSelection) {
      if (!thread || thread.archived || create.isPending) return;
      const quote = selection && toQuote(thread, selection);
      if (quote && panelOwner === undefined) {
        const panel = useRightPanelStore.getState().panels.get(thread.id);
        const active = panel?.open && panel.tabs.find((tab) => tab.id === panel.activeTabId);
        if (active && active.kind === "side-chat") {
          insert(quote, active.threadId);
          return;
        }
      }
      if (quote && !quote.entryId) {
        toast.error(t`The message has not been saved yet`);
        return;
      }
      create.mutate({ source: thread, quote });
      if (selection) window.getSelection()?.removeAllRanges();
    },
  };
}
