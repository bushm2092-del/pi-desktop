import type { AgentSessionEvent } from "@earendil-works/pi-coding-agent";
import type { Message } from "@pi-desktop/protocol";
import { turnMessage } from "../sessions/history.js";
import { addMessageUsage } from "../sessions/message-usage.js";
import { interruptedText } from "../sessions/interrupted-text.js";
import { RunContent } from "./run-content.js";
import { RunLifecycle } from "./run-lifecycle.js";
import type { ChatEvents } from "./run.js";
import { RunTools } from "./run-tools.js";

export class ChatTurn {
  private assistant: Message;
  private readonly content: RunContent;
  private readonly tools: RunTools;
  readonly lifecycle: RunLifecycle;
  hasAssistant = false;

  constructor(
    private readonly user: Message,
    turn: number,
    cwd: string,
    events: ChatEvents,
  ) {
    const { threadId } = user;
    this.assistant = turnMessage(threadId, turn, "assistant", "", "streaming");
    this.lifecycle = new RunLifecycle((lifecycle) =>
      events.lifecycle({ threadId, messageId: this.assistant.id, lifecycle }),
    );
    this.tools = new RunTools(cwd, (tool) => events.tool({ threadId, messageId: this.assistant.id, tool }));
    this.content = new RunContent(
      (offset, delta) => events.delta({ threadId, messageId: this.assistant.id, offset, delta }),
      (block, appendFrom) => events.reasoning({ threadId, messageId: this.assistant.id, block, appendFrom }),
      () =>
        events.contentReplaced({
          threadId,
          messageId: this.assistant.id,
          revision: this.content.revision,
          content: this.content.text,
          reasoning: this.content.reasoning,
        }),
    );
  }

  get accepted() {
    return { userMessage: this.user, assistantMessage: this.assistantSnapshot() };
  }

  private assistantSnapshot(): Message {
    return this.assistant.status === "streaming"
      ? {
          ...this.assistant,
          content: this.content.text,
          contentRevision: this.content.revision,
          reasoning: this.content.reasoning,
          tools: this.tools.snapshot,
          lifecycle: this.lifecycle.snapshot,
        }
      : { ...this.assistant };
  }

  finish(history: Message[], { stopped = false, failed = false } = {}) {
    this.content.closeReasoning();
    const authoritative = history.find(({ id }) => id === this.assistant.id);
    const userMessage = history.find(({ id }) => id === this.user.id);
    const status = stopped ? "stopped" : failed ? "failed" : (authoritative?.status ?? "done");
    const tools = this.tools.finish(authoritative?.tools);
    const { createdAt } = this.assistant;
    this.assistant = { ...(authoritative ?? this.assistantSnapshot()), status, createdAt, tools };
    if (status === "failed") {
      this.assistant.error = failed ? "Pi 无法完成本轮请求" : "Pi 模型请求失败，请检查模型提供商和凭据";
    }
    if (status === "stopped") this.assistant.content = interruptedText(this.assistant.content);
    this.assistant.reasoning = this.assistant.reasoning?.map(({ revision: _revision, ...block }) => ({
      ...block,
      running: false,
    }));
    this.assistant.finishedAt = Date.now();
    this.lifecycle.settled(status === "stopped");
    this.assistant.lifecycle = this.lifecycle.snapshot;
    const compaction = this.lifecycle.snapshot.compaction;
    if (compaction?.status === "done" || compaction?.status === "interrupted") {
      this.assistant.compaction = compaction.status;
    }
    return { message: this.assistant, userMessage };
  }

  observe(event: AgentSessionEvent) {
    if (event.type !== "agent_settled") this.lifecycle.observe(event);
    if (
      event.type === "tool_execution_start" ||
      event.type === "tool_execution_update" ||
      event.type === "tool_execution_end"
    ) {
      const position = this.content.toolPositions.get(event.parentToolCallId ?? event.toolCallId);
      this.tools.observe(event, position ?? { offset: this.content.text.length });
      return;
    }
    if (event.type === "auto_retry_start" || (event.type === "compaction_end" && event.willRetry)) {
      this.content.retryMessage();
    }
    if (event.type === "message_start" && event.message.role === "assistant") {
      this.hasAssistant = true;
      this.content.startMessage();
    }
    if (event.type === "message_update") {
      const update = event.assistantMessageEvent;
      this.content.update(update);
      if (
        update.type === "toolcall_start" ||
        update.type === "toolcall_delta" ||
        update.type === "toolcall_end"
      ) {
        const call =
          update.type === "toolcall_end" ? update.toolCall : update.partial.content[update.contentIndex];
        if (call?.type === "toolCall") {
          this.tools.prepare(
            call,
            this.content.toolPosition(update.contentIndex),
            update.type === "toolcall_end",
          );
        }
      }
    }
    if (event.type === "message_end" && event.message.role === "assistant") {
      this.content.finishMessage(event.message);
      this.assistant.usage = addMessageUsage(this.assistant.usage, event.message.usage);
    }
  }
}
