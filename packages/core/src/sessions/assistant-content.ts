import type { AssistantMessage, ThinkingContent, ToolCall } from "@earendil-works/pi-ai";
import type { ReasoningBlock } from "@pi-desktop/protocol";
import { interruptedText } from "./interrupted-text.js";

export function visibleThinking(block: ThinkingContent) {
  return block.redacted || typeof block.thinking !== "string" ? "" : block.thinking;
}

export function joinAssistantText(prefix: string, text: string) {
  return prefix && text ? `${prefix}\n\n${text}` : prefix + text;
}

export function projectAssistantContent(prefix: string, message: AssistantMessage, startOrder: number) {
  let text = "";
  const reasoning: ReasoningBlock[] = [];
  const tools: { call: ToolCall; offset: number; order: number }[] = [];
  const prefixLength = prefix ? prefix.length + 2 : 0;

  for (const [index, block] of message.content.entries()) {
    if (block.type === "text") {
      text = joinAssistantText(text, block.text);
      continue;
    }
    const offset = text ? prefixLength + text.length : prefix.length;
    const order = startOrder + index;
    if (block.type === "thinking") {
      reasoning.push({ offset, order, text: visibleThinking(block), running: false });
    } else if (block.type === "toolCall") {
      tools.push({ call: block, offset, order });
    }
  }

  if (message.stopReason === "aborted") text = interruptedText(text);
  const content = joinAssistantText(prefix, text);
  for (const block of [...reasoning, ...tools]) block.offset = Math.min(block.offset, content.length);
  return { content, reasoning, tools };
}
