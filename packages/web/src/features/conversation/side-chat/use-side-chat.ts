import { useLingui } from "@lingui/react/macro";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ConversationQuote, Thread } from "@pi-desktop/protocol";
import { toast } from "@pi-desktop/ui/components/toast";
import { errorMessage } from "@/i18n/error-message";
import { useRemoteHosts } from "../../remote/remote-hosts";
import { useRightPanelStore } from "../../right-panel/store";
import { useRpc } from "../../rpc/rpc-provider";
import { threadsKey, type ListedThread } from "../../threads/queries";
import { useQuoteDrafts } from "./quote-drafts";
import type { ConversationSelection } from "./selection";

export function useSideChat(thread: Thread | undefined, panelOwner?: string) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const allowed = Boolean(thread && !thread.archived);
  const create = useMutation({
    mutationFn: async ({ source, quote }: { source: Thread; quote?: ConversationQuote }) => {
      const revision = useRemoteHosts.getState().revision;
      const child = await rpc.request("threads.createSideChat", { threadId: source.id, entryId: quote?.entryId });
      if (revision !== useRemoteHosts.getState().revision) return;
      cache.setQueryData<ListedThread[]>(threadsKey, (list = []) => [child, ...list.filter(({ id }) => id !== child.id)]);
      if (quote) useQuoteDrafts.getState().add(child.id, quote);
      useRightPanelStore.getState().openSideChat(panelOwner ?? source.id, child.id);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const toQuote = (source: Thread, selection: ConversationSelection): ConversationQuote => ({
    threadId: source.id,
    entryId: selection.entryId,
    title: source.title.slice(0, 512) || t`Chat`,
    text: selection.text,
  });

  return {
    allowed,
    pending: create.isPending,
    add(selection: ConversationSelection) {
      if (!thread || thread.archived) return;
      const added = useQuoteDrafts.getState().add(thread.id, toQuote(thread, selection));
      if (!added) {
        toast.error(t`A message can reference up to eight conversation excerpts`);
        return;
      }
      window.getSelection()?.removeAllRanges();
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(`[data-thread-composer="${CSS.escape(thread.id)}"] .cm-content`)?.focus();
      });
    },
    create(selection?: ConversationSelection) {
      if (!thread || thread.archived || create.isPending) return;
      create.mutate({ source: thread, quote: selection ? toQuote(thread, selection) : undefined });
      if (selection) window.getSelection()?.removeAllRanges();
    },
  };
}
