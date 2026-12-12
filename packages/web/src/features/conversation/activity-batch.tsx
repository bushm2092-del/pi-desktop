import { useState, useEffect } from "react";
import { useThreadExtension } from "../extensions/extension-host";
import { useWorkspaceStore } from "../workspace/store";
import { useLingui } from "@lingui/react/macro";
import type { ToolActivity } from "@pi-desktop/protocol";
import { ActivityRow } from "@pi-desktop/ui/components/activity-row";
import { ReasoningRow } from "@pi-desktop/ui/components/reasoning-row";
import { completedActivitySummary, toolActivitySummary } from "./activity-summary";
import type { MessageActivity } from "./message-blocks";
import { CodemodeIcon, PencilToolIcon, SearchToolIcon, TerminalIcon, ToolActivityIcon } from "./tool-icons";
import { ActivityTimeline } from "./activity-timeline";
import { ToolCallTree } from "./tool-call-tree";

function batchIcon(tools: readonly ToolActivity[]) {
  if (tools.some(({ name }) => name === "edit" || name === "write")) return <PencilToolIcon />;
  if (tools.some(({ name }) => name === "bash")) return <TerminalIcon />;
  if (tools.some(({ name }) => ["grep", "find", "ls"].includes(name))) return <SearchToolIcon />;
  if (tools.some(({ name }) => name === "codemode")) return <CodemodeIcon />;
  return <TerminalIcon />;
}

export function MessageReasoningRow({
  activity,
  streaming,
}: {
  activity: Extract<MessageActivity, { type: "reasoning" }>;
  streaming: boolean;
}) {
  const { t } = useLingui();
  const state = useThreadExtension(useWorkspaceStore((s) => s.activeThreadId ?? undefined));
  return (
    <ReasoningRow
      label={state?.hiddenThinking ?? t`Thinking`}
      waitingLabel={t`Thinking…`}
      text={activity.text}
      running={streaming && activity.running}
    />
  );
}

/** 展开后，思考和每次工具调用按发生顺序逐行显示。 */
export function ActivityBatch({
  blocks,
  latestTool,
  complete,
  streaming,
  preparing,
  runningReasoning,
  onPreview,
}: {
  blocks: readonly MessageActivity[];
  latestTool: ToolActivity;
  complete: boolean;
  streaming: boolean;
  /** 模型正在准备下一批工具调用；摘要行直接显示这个状态，避免额外插入一行造成高度跳动。 */
  preparing?: boolean;
  runningReasoning?: Extract<MessageActivity, { type: "reasoning" }>;
  onPreview?: (path: string, patch?: string) => void;
}) {
  const { t, i18n } = useLingui();
  const expanded = useThreadExtension(useWorkspaceStore((s) => s.activeThreadId ?? undefined))?.expanded;
  const [open, setOpen] = useState(expanded ?? false);
  useEffect(() => {
    setOpen(expanded ?? false);
  }, [expanded]);
  const toolBatches = blocks.filter((item) => item.type === "tools");
  const tools = toolBatches.flatMap((item) => item.tools);
  const reasoningCount = blocks.length - toolBatches.length;
  const icon = complete ? batchIcon(tools) : <ToolActivityIcon name={latestTool.name} />;
  const summary = preparing
    ? t`Preparing tool calls…`
    : complete
      ? completedActivitySummary(tools.length, reasoningCount, i18n)
      : toolActivitySummary(latestTool, i18n);
  const running =
    preparing || (streaming && !complete && (latestTool.status === "preparing" || latestTool.status === "running"));

  return (
    <ActivityRow open={open} onOpenChange={setOpen} icon={icon} summary={summary} running={running}>
      <ActivityTimeline label={reasoningCount ? t`Activity` : t`Tool calls`}>
        {blocks.map((block) => {
          if (block.type === "reasoning") {
            return <MessageReasoningRow key={block.id} activity={block} streaming={runningReasoning === block} />;
          }
          return <ToolCallTree key={block.id} tools={block.tools} onPreview={onPreview} />;
        })}
      </ActivityTimeline>
    </ActivityRow>
  );
}
