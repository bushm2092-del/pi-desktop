import { z } from "zod";

export const maxConversationQuoteLength = 32_000;
export const maxConversationQuotes = 8;
const quotesSchema = z.array(z.object({
  threadId: z.string().min(1),
  entryId: z.string().min(1).optional(),
  title: z.string().min(1).max(512),
  text: z.string().min(1).max(maxConversationQuoteLength),
})).min(1).max(maxConversationQuotes);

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
