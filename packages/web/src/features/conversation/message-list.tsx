import { SideChatHeader, type HistoryToggle } from "./side-chat/side-chat-header";
import { useQuoteNavigation } from "./side-chat/quote-navigation";
import { useLingui } from "@lingui/react";
import { Fragment, memo, useId, useLayoutEffect, useMemo, useRef } from "react";
import type { Message, Thread } from "@pi-desktop/protocol";
import { AssistantMessage } from "./assistant-message";
import { CompactionNotice } from "./compaction-notice";
import { TimeSeparator } from "@pi-desktop/ui/components/time-separator";
import { formatClock, formatDay, needsTimeSeparator } from "./format-time";
import { UserMessage } from "./user-message";
import { ScrollToBottomButton } from "./scroll-to-bottom-button";
import { groupTurns, useEarlierTurns } from "./history-turns";
import type { HistoryPage } from "./messages";
import { ConversationPlaceholder } from "./conversation-placeholder";
import { useMessageScroll } from "./use-message-scroll";
import { ConversationTurnNavigator } from "./turn-navigation/conversation-turn-navigator";
import { conversationTurnItems, turnAnchorId } from "./turn-navigation/turn-items";
import { ConversationActions } from "./side-chat/conversation-actions";

/** 消息流：新内容到达时，如果用户本来就在底部附近就保持贴底。 */
export function MessageList({
  threadId,
  messages,
  earlier,
  projectId,
  running,
  onOpenTree,
  thread,
  panelOwner,
  historyToggle,
}: {
  threadId: string;
  messages: readonly Message[];
  earlier: HistoryPage["earlier"];
  projectId: string | null;
  running: boolean;
  onOpenTree?: (entryId: string) => void;
  thread?: Thread;
  panelOwner?: string | null;
  historyToggle?: HistoryToggle;
}) {
  const prefix = useId();
  const tail = useMemo(() => groupTurns(messages), [messages]);
  const boundary = historyToggle?.entryId;
  const expanded = historyToggle?.expanded;
  const { rows, divider } = useMemo(() => {
    const turns = [...earlier, ...tail];
    if (!boundary) return { rows: turns, divider: -1 };
    const divider = expanded ? turns.findIndex((turn) =>
      turn.entryId === boundary || ("first" in turn ? turn.reply?.entryId : turn.replyEntryId) === boundary
    ) + 1 : 0;
    const marker = { id: "history-divider", entryId: undefined, lastAt: turns[divider - 1]?.lastAt, divider: true };
    return { rows: [...turns.slice(0, divider), marker, ...turns.slice(divider)], divider };
  }, [earlier, tail, boundary, expanded]);
  const items = useMemo(
    () => [
      ...earlier.map(({ id, prompt, response }) => ({
        id,
        prompt,
        response,
        targetId: turnAnchorId(prefix, id),
      })),
      ...conversationTurnItems(messages, prefix),
    ],
    [earlier, messages, prefix],
  );
  const { viewport, virtualizer, atBottom, scrollToBottom, activeId, jumpTo } = useMessageScroll(
    threadId,
    rows,
    panelOwner !== undefined,
  );
  const previousExpanded = useRef(expanded);
  useLayoutEffect(() => {
    if (previousExpanded.current !== undefined && previousExpanded.current !== expanded && divider >= 0) {
      virtualizer.scrollToIndex(divider, { align: expanded ? "center" : "start" });
    }
    previousExpanded.current = expanded;
  }, [divider, expanded, virtualizer]);
  useQuoteNavigation(threadId, viewport, rows, jumpTo);
  const latest = messages.findLast(({ role }) => role === "assistant")?.id;
  const streaming = messages.at(-1)?.status === "streaming";
  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <ConversationActions thread={thread} panelOwner={panelOwner} viewport={viewport}>
        <div
          ref={viewport}
          tabIndex={-1}
          className="vertical-scroll-fade-mask-bottom min-h-0 flex-1 overflow-y-auto [--edge-fade-distance:var(--thread-composer-overlap)] [overflow-anchor:none] [scrollbar-gutter:stable_both-edges]"
        >
          <div
            className="relative mx-auto w-full max-w-(--thread-content-max-width)"
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map(({ key, index, start, size }) => {
              const row = rows[index];
              const props = {
                prefix,
                projectId,
                streaming,
                onOpenTree,
                latest,
                previous: rows[index - 1]?.lastAt,
                last: index === rows.length - 1,
              };
              return (
                <div
                  key={key}
                  ref={virtualizer.measureElement}
                  data-index={index}
                  className="absolute inset-x-0 flex flex-col gap-6 px-(--thread-body-inline-padding,var(--padding-toolbar))"
                  style={{ top: start }}
                >
                  {"divider" in row ? (
                    historyToggle && <SideChatHeader {...historyToggle} />
                  ) : "first" in row ? (
                    <TurnMessages {...props} first={row.first} reply={row.reply} />
                  ) : (
                    <EarlierTurn
                      {...props}
                      threadId={threadId}
                      earlier={earlier}
                      index={divider >= 0 && index > divider ? index - 1 : index}
                      height={size}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </ConversationActions>
      {!atBottom && (
        <ScrollToBottomButton
          running={running}
          onClick={(event) => {
            if (event.detail === 0 && event.currentTarget === document.activeElement) {
              viewport.current?.focus({ preventScroll: true });
            }
            scrollToBottom();
          }}
        />
      )}
      <ConversationTurnNavigator threadId={threadId} items={items} activeId={activeId} jumpTo={jumpTo} />
    </div>
  );
}

type TurnProps = {
  prefix: string;
  projectId: string | null;
  streaming: boolean;
  onOpenTree?: (entryId: string) => void;
  latest?: string;
  previous?: number;
  last: boolean;
};

function EarlierTurn({
  threadId,
  earlier,
  index,
  height,
  ...props
}: TurnProps & {
  threadId: string;
  earlier: HistoryPage["earlier"];
  index: number;
  height: number;
}) {
  const page = useEarlierTurns(threadId, earlier, index);
  const row = page.data?.find((turn) => turn.id === earlier[index].id);
  if (!row)
    return (
      <div style={{ height }} className="flex flex-col">
        <ConversationPlaceholder error={page.error} onRetry={() => void page.refetch()} />
      </div>
    );
  return <TurnMessages {...props} first={row.first} reply={row.reply} />;
}

const TurnMessages = memo(function TurnMessages({
  first,
  reply,
  prefix,
  previous,
  latest,
  last,
  projectId,
  streaming,
  onOpenTree,
}: TurnProps & { first: Message; reply?: Message }) {
  const messages = reply ? [first, reply] : [first];
  const { i18n } = useLingui();
  return (
    <>
      {messages.map((message, index) => {
        const standaloneCompaction =
          message.compaction && (message.compaction === "interrupted" || !message.compactionPoints?.length)
            ? message.compaction
            : undefined;
        return (
          <Fragment key={message.id}>
            {message.role === "user" && needsTimeSeparator(previous, message.createdAt) ? (
              <TimeSeparator
                day={formatDay(message.createdAt, i18n)}
                time={formatClock(message.createdAt, i18n.locale)}
                dateTime={new Date(message.createdAt).toISOString()}
                className="-my-2"
              />
            ) : null}
            {message.role === "extension" ? (
              <div className="min-w-0 border-l-2 border-border px-3 text-sm text-secondary" data-entry-id={message.entryId}>
                <div className="font-medium break-all">{message.customType}</div>
                <div className="whitespace-pre-wrap break-words">{message.content}</div>
                {message.images?.map((image, i) => (
                  <img key={i} src={`data:${image.mimeType};base64,${image.data}`} alt={message.customType ?? ""} className="max-w-full" />
                ))}
              </div>
            ) : message.role === "user" ? (
              <>
                <div
                  id={turnAnchorId(prefix, message.id)}
                  className="min-w-0"
                  data-conversation-selection-message={message.role}
                  data-entry-id={message.entryId}
                >
                  <UserMessage message={message} disabled={streaming} onOpenTree={onOpenTree} />
                </div>
                {message.compactionPoints?.map((point) => (
                  <CompactionNotice key={point.id} compaction="done" point={point} />
                ))}
              </>
            ) : (
              <>
                <div
                  className="min-w-0"
                  data-conversation-selection-message={message.role}
                  data-entry-id={message.entryId}
                >
                  <AssistantMessage
                    message={message}
                    projectId={projectId}
                    disabled={streaming}
                    isLatest={message.id === latest}
                    hasFollowingContent={
                      !last || index < messages.length - 1 || Boolean(standaloneCompaction)
                    }
                  />
                </div>
                {standaloneCompaction ? <CompactionNotice compaction={standaloneCompaction} /> : null}
              </>
            )}
          </Fragment>
        );
      })}
    </>
  );
});
