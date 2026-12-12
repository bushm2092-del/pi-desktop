import type { AgentSessionEvent } from "@earendil-works/pi-coding-agent";
import type { ToolCall } from "@earendil-works/pi-ai";
import type { ToolActivity } from "@pi-desktop/protocol";
import { finishedToolStatus, toolFields, toolPath } from "../sessions/tool-status.js";
import { toolInput } from "./tool-input.js";

type ToolEvent = Extract<AgentSessionEvent, { type: `tool_execution_${string}` }>;
type Position = Pick<ToolActivity, "offset" | "order">;

export class RunTools {
  private readonly calls = new Map<string, ToolActivity>();
  private readonly args = new Map<string, unknown>();
  private readonly pending = new Map<string, ToolActivity>();
  private draftTimer?: ReturnType<typeof setTimeout>;

  constructor(
    private readonly cwd: string,
    private readonly publish: (tool: ToolActivity) => void,
  ) {}

  get snapshot() {
    return this.calls.size ? [...this.calls.values()] : undefined;
  }

  prepare(call: ToolCall, position: Position, complete: boolean) {
    if (!call.id || !call.name) return;
    const previous = this.calls.get(call.id);
    if (previous && previous.status !== "preparing") return;
    const path = toolPath(call.arguments)?.slice(0, 4096);
    const input = toolInput(call.name, call.arguments);
    if (
      previous?.name === call.name &&
      previous.path === path &&
      previous.input?.text === input?.text &&
      previous.input?.kind === input?.kind &&
      previous.input?.truncated === input?.truncated
    ) {
      if (complete) this.flush(call.id);
      return;
    }
    this.set(
      {
        id: call.id,
        name: call.name,
        status: "preparing",
        offset: previous?.offset ?? position.offset,
        order: previous?.order ?? position.order,
        path,
        input,
      },
      !complete,
    );
  }

  private flush(id?: string) {
    if (id === undefined) {
      this.draftTimer = undefined;
      for (const tool of this.pending.values()) this.publish(tool);
      this.pending.clear();
      return;
    }
    const tool = this.pending.get(id);
    if (tool) {
      this.pending.delete(id);
      this.publish(tool);
    }
  }

  observe(event: ToolEvent, position: Position) {
    const id = event.toolCallId;
    const previous = this.calls.get(id);
    if (previous && previous.status !== "running" && previous.status !== "preparing") return;
    this.flush(id);
    const parent = event.parentToolCallId ? this.calls.get(event.parentToolCallId) : undefined;
    const ended = event.type === "tool_execution_end";
    if (!ended) this.args.set(id, event.args);
    const result = ended
      ? { ...event.result, isError: event.isError, durationMs: event.durationMs }
      : undefined;
    const partial = event.type === "tool_execution_update" ? event.partialResult : undefined;
    const fields = toolFields(
      event.toolName,
      this.args.get(id),
      this.cwd,
      result ??
        (partial && {
          ...partial,
          isError: false,
          partial: true,
        }),
    );
    this.set({
      ...previous,
      id,
      name: event.toolName,
      parentToolCallId: event.parentToolCallId,
      status: ended ? finishedToolStatus(event.toolName, event.isError, result.content) : "running",
      input: ended ? undefined : previous?.input,
      offset: previous?.offset ?? parent?.offset ?? position.offset,
      order: previous?.order ?? parent?.order ?? position.order,
      ...fields,
      output: fields.output ?? previous?.output,
      truncated: fields.output === undefined ? previous?.truncated : fields.truncated,
      durationMs: event.type === "tool_execution_end" ? event.durationMs : undefined,
    });
    if (ended) this.args.delete(id);
  }

  finish(history: ToolActivity[] | undefined) {
    clearTimeout(this.draftTimer);
    this.pending.clear();
    for (const entry of history ?? []) {
      const live = this.calls.get(entry.id);
      this.calls.set(entry.id, {
        ...live,
        ...entry,
        output: entry.output ?? live?.output,
        durationMs: entry.durationMs ?? live?.durationMs,
      });
    }
    return this.snapshot?.map(({ revision: _revision, input: _input, ...tool }): ToolActivity =>
      tool.status === "running" || tool.status === "preparing" ? { ...tool, status: "interrupted" } : tool,
    );
  }

  private set(tool: ToolActivity, buffer = false) {
    const update = { ...tool, revision: (this.calls.get(tool.id)?.revision ?? 0) + 1 };
    this.calls.set(tool.id, update);
    if (buffer) {
      this.pending.set(tool.id, update);
      this.draftTimer ??= setTimeout(() => this.flush(), 50);
    } else {
      this.pending.delete(tool.id);
      this.publish(update);
    }
  }
}
