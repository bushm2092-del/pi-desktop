import { z } from "zod";

export const maxConversationQuoteLength = 32_000;
export const maxConversationQuotes = 8;
export const conversationQuoteSchema = z.object({
  role: z.enum(["user", "assistant", "mixed"]).optional(),
  offset: z.number().int().nonnegative().optional(),
  threadId: z.string().min(1),
  entryId: z.string().min(1).optional(),
  title: z.string().min(1).max(512),
  text: z.string().min(1).max(maxConversationQuoteLength),
});
const quotesSchema = z.array(conversationQuoteSchema).min(1).max(maxConversationQuotes);

export type ConversationQuote = z.infer<typeof quotesSchema>[number];

const footer = "\n\n[pi-desktop:conversation-quotes]\n";

export function formatConversationQuotes(text: string, quotes: readonly ConversationQuote[]) {
  return quotes.length ? text + footer + JSON.stringify(quotes) : text;
}

export function splitConversationQuotes(text: string): { text: string; quotes: ConversationQuote[] } {
  const index = text.lastIndexOf(footer);
  if (index >= 0) {
    try {
      const parsed = quotesSchema.safeParse(JSON.parse(text.slice(index + footer.length)));
      if (parsed.success) return { text: text.slice(0, index), quotes: parsed.data };
    } catch {
      // Plain messages can contain the marker as literal text.
    }
  }
  return { text, quotes: [] };
}

export function conversationQuoteMarker(index: number) {
  return `〔${index + 1}〕`;
}

export function conversationQuoteParts(text: string, quotes: readonly ConversationQuote[]) {
  let cursor = 0;
  const parts = quotes.map(({ offset, ...quote }, index) => {
    const label = conversationQuoteMarker(index);
    const positioned = offset !== undefined && offset >= cursor && text.startsWith(label, offset);
    const end = positioned ? offset : cursor;
    const prefix = text.slice(cursor, end);
    cursor = positioned ? end + label.length : end;
    return { prefix, quote };
  });
  return { parts, tail: text.slice(cursor) };
}
