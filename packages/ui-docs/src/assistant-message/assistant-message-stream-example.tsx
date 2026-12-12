import { useEffect, useState } from "react";
import type { Message, ReasoningBlock, ToolActivity } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { AgentMessage } from "@pi-desktop/web/preview/agent-message";
import { splitBlocks } from "@pi-desktop/web/preview/message-blocks";
import { AssistantExampleSource } from "./assistant-example-source";

const streamSource = `import { AgentMessage } from "@pi-desktop/web/preview/agent-message";
import { splitBlocks } from "@pi-desktop/web/preview/message-blocks";

export function StreamingReply({ frame, done }: {
  frame: Parameters<typeof splitBlocks>[0];
  done: boolean;
}) {
  return (
    <AgentMessage
      id="assistant-message-stream-preview"
      blocks={splitBlocks(frame)}
      status={done ? "done" : "streaming"}
    />
  );
}`;

export const assistantMessageStream = {
  id: "assistant-message-stream-preview",
  label: "流式回复 · 可重播",
};

const reasoning: ReasoningBlock = {
  order: 0,
  offset: 0,
  text: "先读取发布配置。\n\n核对已启用的检查项。",
  running: true,
};
const tool: ToolActivity = {
  id: "stream-read-config",
  name: "read",
  path: "config/release.ts",
  order: 1,
  offset: 0,
  status: "running",
};
const secondReasoning: ReasoningBlock = {
  order: 2,
  offset: 0,
  text: "配置已读取，接着核对键盘检查清单。\n\n确认发布前的验证范围。",
  running: true,
};
const secondTool: ToolActivity = {
  id: "stream-read-checklist",
  name: "read",
  path: "docs/keyboard-checklist.md",
  order: 3,
  offset: 0,
  status: "running",
};
const firstToolDone: ToolActivity = { ...tool, status: "done" };
const firstReasoningDone = { ...reasoning, running: false };
const activity = {
  reasoning: [firstReasoningDone, { ...secondReasoning, running: false }],
  tools: [firstToolDone, { ...secondTool, status: "done" as const }],
};
const chunks = [
  "已读取发布配置。",
  "\n\n这次发布会运行以下检查：",
  "\n\n- TypeScript 类型检查",
  "\n- 格式检查",
  "\n- 键盘操作检查",
  "\n\n检查结果将汇总到 `report.md`。",
];
const frames: readonly Pick<Message, "content" | "finalResponseStart" | "reasoning" | "tools">[] = [
  { content: "" },
  { content: "", reasoning: [reasoning] },
  { content: "", reasoning: [firstReasoningDone], tools: [tool] },
  { content: "", reasoning: [firstReasoningDone], tools: [firstToolDone] },
  { content: "", reasoning: [firstReasoningDone, secondReasoning], tools: [firstToolDone] },
  { content: "", reasoning: activity.reasoning, tools: [firstToolDone, secondTool] },
  { content: "", ...activity },
  ...chunks.map((_, index) => ({
    ...activity,
    finalResponseStart: 0,
    content: chunks.slice(0, index + 1).join(""),
  })),
];

function StreamPlayback() {
  const [createdAt] = useState(Date.now);
  const [{ index, at }, setFrame] = useState(() => ({ index: 0, at: createdAt }));
  const done = index === frames.length - 1;
  const frame = frames[index]!;
  const waiting =
    frame.tools?.some((tool) => tool.status === "running") || frame.reasoning?.some((block) => block.running);
  const delay = waiting ? 2400 : 450;

  useEffect(() => {
    if (done) return;
    const timer = window.setTimeout(() => setFrame({ index: index + 1, at: Date.now() }), delay);
    return () => window.clearTimeout(timer);
  }, [delay, done, index]);

  return (
    <AgentMessage
      id={assistantMessageStream.id}
      blocks={splitBlocks(frame)}
      status={done ? "done" : "streaming"}
      createdAt={createdAt}
      finishedAt={done ? at : undefined}
    />
  );
}

export function AssistantMessageStreamExample() {
  const [playback, setPlayback] = useState(0);
  return (
    <article
      id={`case-${assistantMessageStream.id}`}
      className="min-w-0 scroll-mt-6 rounded-xl border border-default p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-secondary">{assistantMessageStream.label}</h3>
        <Button size="xs" variant="outline" onClick={() => setPlayback((current) => current + 1)}>
          {playback ? "重播" : "播放"}
        </Button>
      </div>
      {playback > 0 ? (
        <div className="mt-3">
          <StreamPlayback key={playback} />
        </div>
      ) : null}
      <AssistantExampleSource code={streamSource} />
    </article>
  );
}
