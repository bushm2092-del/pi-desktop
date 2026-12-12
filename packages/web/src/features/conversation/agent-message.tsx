import { useLingui } from "@lingui/react/macro";
import { useState, type ReactNode } from "react";
import type {
  ChatLifecycle,
  CompactionPoint,
  Message,
  MessageUsage,
  ToolActivity,
} from "@pi-desktop/protocol";
import { AssistantMessageLayout } from "@pi-desktop/ui/components/assistant-message-layout";
import { InlineNotice } from "@pi-desktop/ui/components/inline-notice";
import { Markdown, type MarkdownFileLinks } from "@pi-desktop/ui/components/markdown";
import { RunLifecycleStatus } from "./run-lifecycle-status";
import { ActivityBatch, MessageReasoningRow } from "./activity-batch";
import { AgentMessageActionBar, type AgentMessageActions } from "./agent-message-actions";
import { CompactionNotice } from "./compaction-notice";
import { formatMessageTime } from "./format-time";
import { selectLiveMessageStatus } from "./live-message-status";
import { groupMessageActivities } from "./message-blocks";
import { TurnHeader } from "./turn-header";

export type { AgentMessageActions };

export type AgentMessageBlock =
  | { id: string; type: "markdown"; phase: "progress" | "answer"; markdown: string }
  | { id: string; type: "reasoning"; text: string; running?: boolean }
  | { id: string; type: "compaction"; point: CompactionPoint }
  | {
      id: string;
      type: "tools";
      tools: readonly ToolActivity[];
    };

export interface AgentMessageProps {
  id: string;
  blocks: readonly AgentMessageBlock[];
  status: Message["status"];
  lifecycle?: ChatLifecycle;
  isLatest?: boolean;
  createdAt: number;
  finishedAt?: number;
  usage?: MessageUsage;
  error?: string;
  defaultExpanded?: boolean;
  copied?: boolean;
  commandsDisabled?: boolean;
  commandError?: string;
  actions?: AgentMessageActions;
  fileLinks?: MarkdownFileLinks;
  hasFollowingContent?: boolean;
  /** 生成结束后显示在回复末尾，例如文件变更摘要和预览入口。 */
  afterContent?: ReactNode;
}

/** 按顺序渲染一轮助手消息的思考、正文和工具。 */
export function AgentMessage({
  id,
  blocks,
  status,
  lifecycle,
  isLatest,
  createdAt,
  finishedAt,
  usage,
  error,
  defaultExpanded = false,
  copied,
  commandsDisabled,
  commandError,
  actions,
  fileLinks,
  hasFollowingContent,
  afterContent,
}: AgentMessageProps) {
  const { t, i18n } = useLingui();
  const [open, setOpen] = useState(defaultExpanded);
  const streaming = status === "streaming";
  const sections = groupMessageActivities(
    blocks,
    hasFollowingContent ||
      status === "failed" ||
      (!streaming &&
        (Boolean(afterContent) ||
          lifecycle?.model?.reason === "length" ||
          lifecycle?.compaction?.status === "failed")),
  );
  // A finished reply keeps only its last text; earlier text, reasoning and tool calls fold under the turn header.
  const finalText = sections.findLast((section) => section.type === "markdown");
  const isIntermediate = (section: (typeof sections)[number]) =>
    section.type === "reasoning" || section.type === "activity" || (section.type === "markdown" && section !== finalText);
  const hasActivity = sections.some(isIntermediate);
  const visible =
    status === "done" && !open ? sections.filter((section) => !isIntermediate(section)) : sections;
  const liveStatus = streaming ? selectLiveMessageStatus(blocks, lifecycle) : undefined;
  // The status row would appear and vanish between tool calls; the trailing tool batch shows it in place instead.
  const preparingBatch =
    liveStatus?.kind === "preparing-tools" && visible.at(-1)?.type === "activity" ? visible.at(-1) : undefined;
  const runningReasoning = liveStatus?.kind === "reasoning" ? liveStatus.block : undefined;

  return (
    <AssistantMessageLayout
      id={id}
      tabIndex={-1}
      assistantLabel={t`Assistant`}
      header={
        <TurnHeader
          status={status}
          createdAt={createdAt}
          finishedAt={finishedAt}
          hasActivity={hasActivity}
          open={open}
          onOpenChange={setOpen}
        />
      }
      footer={
        !streaming && actions ? (
          <AgentMessageActionBar
            actions={actions}
            isLatest={isLatest}
            copied={copied}
            commandsDisabled={commandsDisabled}
            commandError={commandError}
            time={formatMessageTime(createdAt, i18n)}
            usage={usage}
          />
        ) : null
      }
    >
      {visible.map((block) => {
        if (block.type === "markdown") {
          return (
            <Markdown key={block.id} fileLinks={fileLinks} streaming={streaming && block === visible.at(-1)}>
              {block.markdown}
            </Markdown>
          );
        }
        if (block.type === "compaction") {
          return <CompactionNotice key={block.id} compaction="done" point={block.point} />;
        }
        if (block.type === "reasoning") {
          return (
            <MessageReasoningRow key={block.id} activity={block} streaming={runningReasoning === block} />
          );
        }
        return (
          <ActivityBatch
            key={block.id}
            blocks={block.blocks}
            latestTool={block.latestTool}
            complete={block.complete}
            streaming={streaming}
            preparing={block === preparingBatch}
            runningReasoning={runningReasoning}
            onPreview={actions?.onPreviewFile}
          />
        );
      })}
      {!streaming ? afterContent : null}
      <RunLifecycleStatus lifecycle={lifecycle} streaming={streaming} liveStatus={preparingBatch ? undefined : liveStatus} />
      {status === "failed" ? (
        <InlineNotice className="text-sm">{error || t`Could not generate a reply. Try again.`}</InlineNotice>
      ) : null}
    </AssistantMessageLayout>
  );
}
