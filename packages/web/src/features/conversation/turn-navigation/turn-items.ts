import { parsePromptReferenceText, splitConversationQuotes, type Message } from "@pi-desktop/protocol";
import type { TurnNavigatorItem } from "@pi-desktop/ui/components/turn-navigator";

function excerpt(text: string, limit: number) {
  const preview = text.trimStart().slice(0, limit + 1).trimEnd();
  return preview.length > limit ? `${preview.slice(0, limit).trimEnd()}…` : preview;
}

export function turnAnchorId(prefix: string, messageId: string) {
  return `${prefix}-${messageId}`;
}

export function conversationTurnItems(messages: readonly Message[], prefix: string): TurnNavigatorItem[] {
  const items: TurnNavigatorItem[] = [];
  for (const message of messages) {
    if (message.role === "user") {
      items.push({ id: message.id, targetId: turnAnchorId(prefix, message.id),
        prompt: excerpt(parsePromptReferenceText(splitConversationQuotes(message.content).text).text, 160).replace(/\s+/gu, " ") });
    } else if (message.role === "assistant") {
      const turn = items.at(-1);
      if (!turn) continue;
      const response = excerpt(message.content, 1200);
      if (response) turn.response = response;
    }
  }
  return items;
}
