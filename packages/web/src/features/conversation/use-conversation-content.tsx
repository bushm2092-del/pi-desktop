import { afterBranchPoint } from "./side-chat/branch-history";
import { useLingui } from "@lingui/react/macro";
import { useMemo, useState } from "react";
import { Composer } from "../composer/composer";
import { ConversationPlaceholder } from "./conversation-placeholder";
import { ContextUsage } from "./conversation-usage";
import { MessageList } from "./message-list";
import { isRunning, useEnqueueMessage, useMessages, useSendMessage, useStopChat } from "./messages";
import { useThreads } from "../threads/queries";
import { useActiveThreadRead } from "../threads/use-active-thread-read";
import { UnarchiveThreadButton } from "../threads/unarchive-thread-button";
import { useWorkspaceStore } from "../workspace/store";
import { SessionTreeDialog } from "./session-tree/session-tree-dialog";
import { restoreConversationDraft } from "./side-chat/quote-drafts";

export function useConversationContent({ threadId, panelOwner }: {
  threadId: string;
  panelOwner?: string | null;
}) {
  const { t } = useLingui();
  const [treeEntryId, setTreeEntryId] = useState<string>();
  const { data: history, isSuccess, isFetching, error, refetch } = useMessages(threadId);
  const messages = history?.messages;
  const send = useSendMessage();
  const enqueue = useEnqueueMessage();
  const stop = useStopChat();
  const { data: threads } = useThreads();
  const thread = threads?.find((thread) => thread.id === threadId);
  const sourceId = panelOwner !== undefined ? thread?.sourceEntryId : undefined;
  const branch = useMemo(() => sourceId && history ? afterBranchPoint(history, sourceId) : undefined, [history, sourceId]);
  const source = threads?.find(item => item.id === thread?.parentThreadId);
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? history : branch ?? history;
  const projectId = thread?.projectId ?? null;
  const modalOpen = useWorkspaceStore((state) => state.settingsOpen || state.searchOpen);
  const running = isRunning(messages) || !!thread?.running;
  const lastMessage = messages?.at(-1);
  const canRead = isSuccess && !isFetching && !running && !modalOpen;
  useActiveThreadRead(threadId, canRead ? thread?.unreadVersion : undefined);

  return {
    body: visible ? (
        <>
          <MessageList
            key={threadId}
            historyToggle={branch && sourceId ? {
              source: source?.title || t`Chat`,
              expanded,
              toggle: () => setExpanded((value) => !value),
              entryId: sourceId,
            } : undefined}
            earlier={visible.earlier}
            threadId={threadId}
            projectId={projectId}
            messages={visible.messages}
            running={running}
            thread={thread}
            panelOwner={panelOwner}
            onOpenTree={thread && !thread.archived ? setTreeEntryId : undefined}
          />
          {thread && treeEntryId && (
            <SessionTreeDialog
              thread={thread}
              initialEntryId={treeEntryId}
              onClose={() => setTreeEntryId(undefined)}
              onDraft={(value) => restoreConversationDraft(threadId, projectId, value)}
            />
          )}
        </>
    ) : (
      <ConversationPlaceholder error={error} onRetry={() => void refetch()} />
    ),
    composer: thread?.archived ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-default px-3 py-2 text-sm">
          <span className="text-tertiary">{t`This chat is archived`}</span>
          <UnarchiveThreadButton thread={thread} />
        </div>
      ) : (
        <Composer
          draftKey={threadId}
          leadingAction={messages?.length ? <ContextUsage key={threadId} threadId={threadId} /> : null}
          threadId={threadId}
          projectId={projectId}
          placeholder={panelOwner !== undefined ? t`Ask in side chat` : t`Continue the conversation`}
          running={running}
          queuedMessages={lastMessage?.status === "streaming" ? lastMessage.lifecycle?.queued?.messages : undefined}
          onSubmit={async (text, images, { model, effort }, { mode, references }) => {
            if (mode) {
              await enqueue.mutateAsync({ threadId, text, images, references, mode });
              return;
            }
            await send.mutateAsync({
              threadId,
              text,
              images,
              model: model ?? undefined,
              thinkingLevel: effort ?? undefined,
              references,
            });
          }}
          onStop={async () => void (await stop.mutateAsync(threadId))}
        />
    ),
  };
}
