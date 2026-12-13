import { useEffect } from "react";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  Message,
  MethodParams,
  MethodResult,
  ReasoningBlock,
  Thread,
  ToolActivity,
  WorkspacePreferences,
} from "@pi-desktop/protocol";
import { createMessageBatch } from "./message-batch";
import { useRpc } from "../rpc/rpc-provider";
import { threadModelKey } from "../composer/models";
import { threadsKey } from "../threads/queries";
import { preferencesKey } from "../settings/preferences";
import { clearLocalRun, advanceLocalRun, notifyLocalRunFinished, trackLocalRun } from "./run-notifications";
import { refreshUsage } from "./conversation-usage";
import { useRunNotices } from "./run-notice-store";
import { useWorkspaceStore } from "../workspace/store";
import { useRemoteHosts } from "../remote/remote-hosts";

export const messagesKey = (threadId: string) => ["messages", threadId] as const;

export type HistoryPage = MethodResult<"threads.history">;
export const PAGE_SIZE = 20;

function updateMessages(
  client: QueryClient,
  key: ReturnType<typeof messagesKey>,
  update: (list?: Message[]) => Message[] | undefined,
) {
  return client.setQueryData<HistoryPage>(key, (page) => {
    const messages = update(page?.messages);
    return messages && { earlier: page?.earlier ?? [], messages };
  });
}

function appendAccepted(list: Message[], ...accepted: Message[]) {
  return [...list, ...accepted.filter(({ id }) => !list.some((item) => item.id === id))];
}

function applyTools(existing: ToolActivity[] = [], incoming: readonly ToolActivity[]) {
  const tools = new Map(existing.map((tool) => [tool.id, tool]));
  for (const tool of incoming) {
    const previous = tools.get(tool.id);
    if (!previous || (tool.revision ?? 0) > (previous.revision ?? 0)) tools.set(tool.id, tool);
  }
  return [...tools.values()];
}

function applyReasoning(existing: ReasoningBlock[] = [], incoming: readonly ReasoningBlock[]) {
  const blocks = new Map(existing.map((block) => [block.order, block]));
  for (const block of incoming) {
    const previous = blocks.get(block.order);
    if (!previous || (block.revision ?? 0) > (previous.revision ?? 0)) blocks.set(block.order, block);
  }
  return [...blocks.values()];
}

export function useMessages(threadId: string, enabled = true) {
  const rpc = useRpc();
  return useQuery({
    queryKey: messagesKey(threadId),
    queryFn: () => rpc.request("threads.history", { threadId, limit: PAGE_SIZE }),
    enabled,
    structuralSharing: (previous, incoming) => {
      // A snapshot fetched during a run can be older than a delta already applied to this cache.
      const before = (previous as HistoryPage | undefined)?.messages;
      const page = incoming as HistoryPage;
      const messages = page.messages.map((message) => {
        if (message.status !== "streaming") return message;
        const old = before?.find(({ id }) => id === message.id);
        if (!old) return message;
        if (old.status !== "streaming") return old;
        const oldRevision = old.contentRevision ?? 0;
        const incomingRevision = message.contentRevision ?? 0;
        return {
          ...message,
          contentRevision: Math.max(oldRevision, incomingRevision),
          content:
            oldRevision > incomingRevision ||
            (oldRevision === incomingRevision && old.content.startsWith(message.content))
              ? old.content
              : message.content,
          lifecycle:
            (old.lifecycle?.revision ?? -1) > (message.lifecycle?.revision ?? -1)
              ? old.lifecycle
              : message.lifecycle,
          tools: old.tools || message.tools ? applyTools(old.tools, message.tools ?? []) : undefined,
          reasoning:
            oldRevision > incomingRevision
              ? old.reasoning
              : oldRevision < incomingRevision
                ? message.reasoning
                : old.reasoning || message.reasoning
                  ? applyReasoning(old.reasoning, message.reasoning ?? [])
                  : undefined,
        };
      });
      return { ...page, messages };
    },
  });
}

export function useChatStream() {
  const rpc = useRpc();
  const queryClient = useQueryClient();
  const workspaceKey = useRemoteHosts((state) => state.activeKey);
  useEffect(() => {
    const refreshing = new Set<string>();
    let disposed = false;
    async function recoverMessages(threadId: string) {
      const queryKey = messagesKey(threadId);
      const query = queryClient.getQueryCache().find({ queryKey });
      if (!query || refreshing.has(threadId)) return;
      refreshing.add(threadId);
      // The in-flight snapshot may have been taken before the update that exposed a gap.
      await query.promise?.catch(() => undefined);
      refreshing.delete(threadId);
      if (!disposed) void queryClient.invalidateQueries({ queryKey }, { cancelRefetch: false });
    }

    const { enqueue, flush } = createMessageBatch((threadId, updates) => {
      updateMessages(queryClient, messagesKey(threadId), (list) => {
        if (!list || [...updates.keys()].some((id) => !list.some((item) => item.id === id))) {
          void recoverMessages(threadId);
        }
        return list?.map((item) =>
          item.status === "streaming"
            ? (updates.get(item.id)?.reduce((value, apply) => apply(value), item) ?? item)
            : item,
        );
      });
    });
    document.addEventListener("visibilitychange", flush);
    const offBoardChanged = rpc.on("threads.boardChanged", () => {
      void queryClient.invalidateQueries({ queryKey: threadsKey });
    });
    const offReadChanged = rpc.on("threads.readChanged", () => {
      void queryClient.invalidateQueries({ queryKey: threadsKey });
    });
    const offReplaced = rpc.on("threads.replaced", ({ from, threadId, draft }) => {
      const state = useWorkspaceStore.getState();
      if (draft !== undefined && !state.drafts[threadId]) state.setDraft(threadId, draft);
      if (state.activeThreadId === from) state.openThread(threadId);
    });
    const offThreadChanged = rpc.on("threads.changed", ({ threadId }) => {
      flush();
      void recoverMessages(threadId);
      void queryClient.invalidateQueries({ queryKey: threadsKey });
      void refreshUsage(queryClient, threadId);
      void queryClient.invalidateQueries({ queryKey: threadModelKey(threadId) });
      void queryClient.invalidateQueries({ queryKey: ["thread-tree", threadId] });
    });
    const offStarted = rpc.on(
      "chat.started",
      ({ threadId, userMessage, assistantMessage, replacesAssistantId }) => {
        flush();
        advanceLocalRun(threadId, assistantMessage.id);
        const updated = updateMessages(
          queryClient,
          messagesKey(threadId),
          (list) =>
            list &&
            appendAccepted(
              replacesAssistantId ? list.filter(({ id }) => id !== replacesAssistantId) : list,
              userMessage,
              assistantMessage,
            ),
        );
        if (!updated) void recoverMessages(threadId);
        void queryClient.invalidateQueries({ queryKey: threadsKey });
      },
    );
    const offDelta = rpc.on("chat.delta", ({ threadId, messageId, offset, delta }) =>
      enqueue(threadId, messageId, (item) => {
        if (offset > item.content.length) void recoverMessages(threadId);
        if (offset > item.content.length || offset + delta.length <= item.content.length) return item;
        return { ...item, content: item.content + delta.slice(item.content.length - offset) };
      }),
    );
    const offReasoning = rpc.on("chat.reasoning", ({ threadId, messageId, block, appendFrom }) =>
      enqueue(threadId, messageId, (item) => {
        const previous = item.reasoning?.find(({ order }) => order === block.order);
        if (previous?.revision && previous.revision >= (block.revision ?? 0)) return item;
        const text = previous?.text ?? "";
        if (appendFrom !== undefined && appendFrom > text.length) {
          void recoverMessages(threadId);
          return item;
        }
        const update =
          appendFrom === undefined ? block : { ...block, text: text.slice(0, appendFrom) + block.text };
        return { ...item, reasoning: applyReasoning(item.reasoning, [update]) };
      }),
    );
    const offContentReplaced = rpc.on(
      "chat.contentReplaced",
      ({ threadId, messageId, revision, content, reasoning }) =>
        enqueue(threadId, messageId, (item) =>
          revision > (item.contentRevision ?? 0)
            ? { ...item, content, reasoning, contentRevision: revision }
            : item,
        ),
    );
    const offTool = rpc.on("chat.tool", ({ threadId, messageId, tool }) =>
      enqueue(threadId, messageId, (item) => ({ ...item, tools: applyTools(item.tools, [tool]) })),
    );
    const offLifecycle = rpc.on("chat.lifecycle", ({ threadId, messageId, lifecycle }) =>
      enqueue(threadId, messageId, (item) =>
        lifecycle.revision > (item.lifecycle?.revision ?? -1) ? { ...item, lifecycle } : item,
      ),
    );
    const offFinished = rpc.on("chat.finished", ({ threadId, message, userMessage, continues }) => {
      flush();
      const key = messagesKey(threadId);
      updateMessages(queryClient, key, (list) =>
        list?.map((item) => {
          if (item.id === message.id) return message;
          if (item.id === userMessage?.id) return userMessage;
          return item;
        }),
      );
      void queryClient.invalidateQueries({ queryKey: threadsKey });
      void refreshUsage(queryClient, threadId);
      void queryClient.invalidateQueries({ queryKey: threadModelKey(threadId) });
      if (
        (!userMessage && !message.entryId && message.status === "done") ||
        message.compaction === "done" ||
        (queryClient.getQueryData<HistoryPage>(key)?.messages.length ?? 0) > PAGE_SIZE * 2 ||
        !queryClient.getQueryData<HistoryPage>(key)?.messages.some(({ id }) => id === message.id)
      ) {
        void recoverMessages(threadId);
      }
      if (continues) return;
      if (!userMessage && !message.entryId && message.status === "done") {
        clearLocalRun(threadId, message.id);
        return;
      }
      if (message.status === "done" || message.status === "failed") {
        useRunNotices.getState().add({
          id: message.id,
          threadId,
          workspaceKey,
          status: message.status,
          time: message.finishedAt ?? Date.now(),
        });
      }
      notifyLocalRunFinished(
        threadId,
        message,
        queryClient.getQueryData<WorkspacePreferences>(preferencesKey),
        () =>
          useRemoteHosts.getState().activeKey === workspaceKey &&
          !!queryClient
            .getQueryData<Thread[]>(threadsKey)
            ?.some((thread) => thread.id === threadId && !thread.archived),
      );
    });
    return () => {
      document.removeEventListener("visibilitychange", flush);
      flush();
      disposed = true;
      offBoardChanged();
      offReadChanged();
      offReplaced();
      offThreadChanged();
      offStarted();
      offDelta();
      offReasoning();
      offContentReplaced();
      offTool();
      offLifecycle();
      offFinished();
    };
  }, [rpc, queryClient, workspaceKey]);
}

export function useSendMessage() {
  const rpc = useRpc();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: MethodParams<"chat.send">) => rpc.request("chat.send", params),
    onSuccess: ({ userMessage, assistantMessage }, { threadId }) => {
      trackLocalRun(threadId, assistantMessage.id);
      updateMessages(queryClient, messagesKey(threadId), (list = []) =>
        appendAccepted(list, userMessage, assistantMessage),
      );
      void queryClient.invalidateQueries({ queryKey: threadsKey });
    },
  });
}

export function useStopChat() {
  const rpc = useRpc();
  return useMutation({ mutationFn: (threadId: string) => rpc.request("chat.stop", { threadId }) });
}

export function useEnqueueMessage() {
  const rpc = useRpc();
  return useMutation({
    mutationFn: (params: MethodParams<"chat.enqueue">) => rpc.request("chat.enqueue", params),
  });
}

export function isRunning(messages: readonly Message[] | undefined) {
  return messages?.at(-1)?.status === "streaming";
}
