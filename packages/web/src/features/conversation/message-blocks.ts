import type { Message, ToolActivity } from "@pi-desktop/protocol";
import type { AgentMessageBlock } from "./agent-message";

export type MessageActivity = Extract<AgentMessageBlock, { type: "reasoning" | "tools" }>;

type MessageSection =
  | Exclude<AgentMessageBlock, { type: "tools" }>
  | {
      id: string;
      type: "activity";
      blocks: readonly MessageActivity[];
      latestTool: ToolActivity;
      complete: boolean;
    };

export function groupMessageActivities(
  blocks: readonly AgentMessageBlock[],
  hasFollowingContent = false,
): readonly MessageSection[] {
  const sections: MessageSection[] = [];
  let activities: MessageActivity[] = [];
  let latestTool: ToolActivity | undefined;
  function appendActivities(complete: boolean) {
    const first = activities[0];
    if (first && latestTool) {
      sections.push({
        id: `activity-${first.id}`,
        type: "activity",
        blocks: activities,
        latestTool,
        complete,
      });
    } else {
      sections.push(...activities.filter((block) => block.type === "reasoning"));
    }
    activities = [];
    latestTool = undefined;
  }

  for (const block of blocks) {
    if (block.type === "markdown" || block.type === "compaction") {
      appendActivities(true);
      sections.push(block);
    } else {
      activities.push(block);
      if (block.type === "tools") latestTool = block.tools.at(-1) ?? latestTool;
    }
  }
  appendActivities(hasFollowingContent);
  return sections;
}

export function splitBlocks({
  content,
  finalResponseStart,
  tools = [],
  reasoning = [],
  compactionPoints = [],
}: Pick<
  Message,
  "content" | "finalResponseStart" | "tools" | "reasoning" | "compactionPoints"
>): AgentMessageBlock[] {
  const activities = [
    ...tools.map((tool) => ({ tool, offset: tool.offset ?? 0, order: tool.order ?? -1 })),
    ...reasoning.map((block) => ({ block, offset: block.offset, order: block.order })),
    ...compactionPoints.map((point) => ({ point, offset: point.offset, order: point.order })),
  ].sort((a, b) => a.offset - b.offset || a.order - b.order);
  const blocks: AgentMessageBlock[] = [];
  function appendText(start: number, end: number) {
    const boundary = Math.min(end, Math.max(start, finalResponseStart ?? end));
    pushText(blocks, content, start, boundary, "progress");
    pushText(blocks, content, boundary, end, "answer");
  }

  let cursor = 0;
  let batch: { offset: number; tools: ToolActivity[] } | undefined;
  for (const activity of activities) {
    const offset = Math.min(activity.offset, content.length);
    appendText(cursor, offset);
    cursor = offset;
    if ("block" in activity) {
      const { order, text, running } = activity.block;
      blocks.push({ type: "reasoning", id: `reasoning-${order}`, text, running });
      batch = undefined;
    } else if ("point" in activity) {
      blocks.push({ type: "compaction", id: `compaction-${activity.point.id}`, point: activity.point });
      batch = undefined;
    } else if (batch?.offset === activity.offset) {
      batch.tools.push(activity.tool);
    } else {
      batch = { offset: activity.offset, tools: [activity.tool] };
      blocks.push({ type: "tools", id: `tools-${activity.tool.id}`, tools: batch.tools });
    }
  }
  appendText(cursor, content.length);
  if (finalResponseStart === undefined) {
    const lastText = blocks.findLast((block) => block.type === "markdown");
    if (lastText) lastText.phase = "answer";
  }
  return blocks;
}

function pushText(
  blocks: AgentMessageBlock[],
  content: string,
  start: number,
  end: number,
  phase: "progress" | "answer",
) {
  const markdown = content.slice(start, end).trim();
  if (markdown) blocks.push({ type: "markdown", id: `text-${start}`, phase, markdown });
}
