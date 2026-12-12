import type { AgentSessionEvent } from "@earendil-works/pi-coding-agent";
import type { ChatLifecycle } from "@pi-desktop/protocol";

export class RunLifecycle {
  private state: ChatLifecycle = { revision: 0, phase: "starting", step: 0 };

  constructor(private readonly publish: (state: ChatLifecycle) => void) {}

  get snapshot() {
    return this.state;
  }

  stopping() {
    if (this.state.phase !== "settled") this.update({ phase: "stopping" });
  }

  queue(queued: NonNullable<ChatLifecycle["queued"]>) {
    this.update({ queued });
  }

  settled(aborted?: boolean) {
    this.update({
      phase: "settled",
      aborted,
      willRetry: undefined,
      retry: undefined,
      summaryRetry: undefined,
    });
  }

  observe(event: AgentSessionEvent) {
    switch (event.type) {
      case "agent_start":
        return this.update({ phase: "starting", model: undefined, retry: undefined, willRetry: undefined });
      case "turn_start":
        return this.update({ phase: "model", step: this.state.step + 1, model: { phase: "waiting" } });
      case "message_start":
        if (event.message.role === "assistant") this.model("waiting");
        return;
      case "message_update": {
        const update = event.assistantMessageEvent;
        switch (update.type) {
          case "start":
            return this.model("waiting");
          case "text_start":
          case "text_delta":
          case "text_end":
            return this.model("text");
          case "thinking_start":
          case "thinking_delta":
          case "thinking_end":
            return this.model("thinking");
          case "toolcall_start":
          case "toolcall_delta":
          case "toolcall_end":
            return this.model("tool-call");
          case "done":
          case "error":
            return this.model(update.type, update.reason);
        }
        return;
      }
      case "message_end": {
        if (event.message.role !== "assistant" || event.message.stopReason === "pending") return;
        const reason = event.message.stopReason;
        return this.model(reason === "error" || reason === "aborted" ? "error" : "done", reason);
      }
      case "tool_execution_start":
        return this.update({ phase: "tools" });
      case "turn_end":
        return this.update({ phase: "between-steps" });
      case "agent_end":
        return this.update({ phase: "settling", willRetry: event.willRetry });
      case "agent_settled":
        return this.settled(event.aborted);
      case "auto_retry_start":
        return this.update({
          retry: { attempt: event.attempt, maxAttempts: event.maxAttempts, delayMs: event.delayMs },
        });
      case "auto_retry_end":
        return this.update({ retry: undefined });
      case "compaction_start":
        return this.update({ compaction: { reason: event.reason, status: "running" } });
      case "compaction_end":
        return this.update({
          compaction: {
            reason: event.reason,
            status: event.aborted ? "interrupted" : event.result ? "done" : "failed",
            willRetry: event.willRetry,
          },
        });
      case "summarization_retry_scheduled":
        return this.update({
          summaryRetry: {
            attempt: event.attempt,
            maxAttempts: event.maxAttempts,
            delayMs: event.delayMs,
            running: false,
          },
        });
      case "summarization_retry_attempt_start":
        if (this.state.summaryRetry)
          this.update({ summaryRetry: { ...this.state.summaryRetry, running: true } });
        return;
      case "summarization_retry_finished":
        return this.update({ summaryRetry: undefined });
    }
  }

  private model(
    phase: NonNullable<ChatLifecycle["model"]>["phase"],
    reason?: NonNullable<ChatLifecycle["model"]>["reason"],
  ) {
    if (this.state.model?.phase === phase && this.state.model.reason === reason) return;
    this.update({ model: { phase, reason } });
  }

  private update(patch: Partial<Omit<ChatLifecycle, "revision">>) {
    if (this.state.phase === "settled") return;
    if (this.state.phase === "stopping" && patch.phase !== "settled") patch.phase = "stopping";
    if (Object.entries(patch).every(([key, value]) => this.state[key as keyof ChatLifecycle] === value))
      return;
    this.state = { ...this.state, ...patch, revision: this.state.revision + 1 };
    this.publish(this.state);
  }
}
