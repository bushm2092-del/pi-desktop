import type { AssistantMessage, AssistantMessageEvent } from "@earendil-works/pi-ai";
import type { ReasoningBlock } from "@pi-desktop/protocol";
import {
  joinAssistantText,
  projectAssistantContent,
  visibleThinking,
} from "../sessions/assistant-content.js";

export class RunContent {
  text = "";
  private prefix = "";
  private startOrder = 0;
  private lastTextOrder = -1;
  private latestOrder = -1;
  private attempt?: { text: string; order: number; retryable: boolean };
  revision = 0;
  private readonly blocks = new Map<number, ReasoningBlock>();
  readonly toolPositions = new Map<string, { offset: number; order: number }>();

  constructor(
    private readonly onText: (offset: number, delta: string) => void,
    private readonly onReasoning: (block: ReasoningBlock, appendFrom?: number) => void,
    private readonly onReplace: () => void,
  ) {}

  startMessage() {
    this.attempt = { text: this.prefix, order: this.startOrder, retryable: false };
  }

  retryMessage() {
    if (!this.attempt?.retryable) return;
    const { text, order } = this.attempt;
    this.attempt = undefined;
    this.text = this.prefix = text;
    this.startOrder = order;
    this.latestOrder = this.lastTextOrder = order - 1;
    for (const key of this.blocks.keys()) if (key >= order) this.blocks.delete(key);
    for (const [id, position] of this.toolPositions)
      if (position.order >= order) this.toolPositions.delete(id);
    this.revision++;
    this.onReplace();
  }

  get reasoning() {
    return this.blocks.size ? [...this.blocks.values()] : undefined;
  }

  toolPosition(contentIndex: number) {
    return { offset: this.text.length, order: this.startOrder + contentIndex };
  }

  update(event: AssistantMessageEvent) {
    if (!("contentIndex" in event)) return;
    const order = this.startOrder + event.contentIndex;
    if (order > this.latestOrder) {
      this.closeReasoning();
      this.latestOrder = order;
    }
    if (event.type === "text_delta" && event.delta) {
      const text =
        this.lastTextOrder === order
          ? event.delta
          : joinAssistantText(this.text, event.delta).slice(this.text.length);
      this.lastTextOrder = order;
      this.appendText(text);
    } else if (
      event.type === "thinking_start" ||
      event.type === "thinking_delta" ||
      event.type === "thinking_end"
    ) {
      const part = event.partial.content[event.contentIndex];
      if (part?.type !== "thinking") return;
      const previous = this.blocks.get(order);
      const atEnd = event.type === "thinking_end";
      const offset = previous?.offset ?? this.text.length;
      const running = !atEnd && order === this.latestOrder && (previous?.running ?? true);
      if (part.redacted || atEnd) {
        this.publishReasoning({ order, offset, running, text: visibleThinking(part) });
      } else {
        const delta = event.type === "thinking_delta" ? event.delta : "";
        const current = previous?.text ?? "";
        this.publishReasoning({ order, offset, running, text: current + delta }, current.length);
      }
    }
  }

  finishMessage(message: AssistantMessage) {
    const projection = projectAssistantContent(this.prefix, message, this.startOrder);
    const append = projection.content.startsWith(this.text);
    if (append) this.appendText(projection.content.slice(this.text.length));
    for (const block of projection.reasoning) this.publishReasoning(block);
    this.closeReasoning();
    for (const { call, offset, order } of projection.tools) {
      this.toolPositions.set(call.id, { offset, order });
    }
    this.prefix = projection.content;
    this.startOrder += message.content.length;
    if (this.attempt)
      this.attempt.retryable = message.stopReason === "error" || message.stopReason === "aborted";
    if (!append) {
      this.text = projection.content;
      this.revision++;
      this.onReplace();
    }
  }

  closeReasoning() {
    const block = this.blocks.get(this.latestOrder);
    if (block?.running) this.publishReasoning({ ...block, running: false });
  }

  private appendText(delta: string) {
    if (!delta) return;
    const offset = this.text.length;
    this.text += delta;
    this.onText(offset, delta);
  }

  private publishReasoning(block: ReasoningBlock, appendFrom?: number) {
    const previous = this.blocks.get(block.order);
    if (
      previous?.text === block.text &&
      previous.offset === block.offset &&
      previous.running === block.running
    ) {
      return;
    }
    const update = { ...block, revision: (previous?.revision ?? 0) + 1 };
    this.blocks.set(block.order, update);
    this.onReasoning(
      appendFrom === undefined ? update : { ...update, text: update.text.slice(appendFrom) },
      appendFrom,
    );
  }
}
