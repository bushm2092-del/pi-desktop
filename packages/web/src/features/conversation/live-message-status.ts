import type { ChatLifecycle, ToolActivity } from "@pi-desktop/protocol";
import type { AgentMessageBlock } from "./agent-message";
import type { MessageActivity } from "./message-blocks";

export type LiveActivity =
  | { kind: "reasoning"; block: Extract<MessageActivity, { type: "reasoning" }> }
  | { kind: "tool"; block: Extract<MessageActivity, { type: "tools" }>; tool: ToolActivity };

type LifecycleStatus =
  | { kind: "stopping" | "compacting" | "settling" | "preparing-tools" | "waiting" }
  | { kind: "retrying-summary" | "retrying-response"; attempt: number; maxAttempts: number };

export type LiveMessageStatus = LiveActivity | LifecycleStatus;

function latestActivity(blocks: readonly AgentMessageBlock[], toolsOnly: boolean): LiveActivity | undefined {
  for (let index = blocks.length - 1; index >= 0; index--) {
    const block = blocks[index]!;
    if (block.type === "tools") {
      const tool = block.tools.findLast(({ status }) => status === "preparing" || status === "running");
      if (tool) return { kind: "tool", block, tool };
    } else if (!toolsOnly && block.type === "reasoning" && block.running) {
      return { kind: "reasoning", block };
    }
  }
}

/** Each streaming reply has one live status; a named tool supersedes the generic preparation label. */
export function selectLiveMessageStatus(
  blocks: readonly AgentMessageBlock[],
  lifecycle?: ChatLifecycle,
): LiveMessageStatus | undefined {
  const { phase, model, retry, compaction, summaryRetry } = lifecycle ?? {};
  if (phase === "stopping") return { kind: "stopping" };
  if (summaryRetry) return { kind: "retrying-summary", ...summaryRetry };
  if (compaction?.status === "running") return { kind: "compacting" };
  if (retry) return { kind: "retrying-response", ...retry };
  if (phase === "settling") return { kind: "settling" };
  if (phase === "model" && model?.phase === "tool-call") {
    return latestActivity(blocks, true) ?? { kind: "preparing-tools" };
  }
  return latestActivity(blocks, false) ?? (!blocks.length && phase !== "settled" ? { kind: "waiting" } : undefined);
}
