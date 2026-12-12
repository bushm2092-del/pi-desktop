import assert from "node:assert/strict";
import { test } from "node:test";
import { splitConversationQuotes } from "@pi-desktop/protocol";
import { afterBranchPoint } from "../src/features/conversation/side-chat/branch-history.ts";
import {
  composerClipboardText,
  encodeMention,
  quoteToken,
  quotedParts,
  readComposerDocument,
  savedComposerDocument,
  serializeComposer,
  writeComposerDocument,
} from "../src/features/composer/input/composer-document.ts";

test("inline quotes survive mixed references, drafts, editing and literal mention text", () => {
  const quote = {
    threadId: "parent",
    entryId: "reply",
    title: "Parent",
    role: "assistant",
    text: 'line 1\n@secret /skill:x "mixed" 😀',
  };
  const token = quoteToken(quote);
  const file = encodeMention({ kind: "file", target: "index.ts" });
  const skill = encodeMention({ kind: "skill", target: "review" });
  const value = "  before" + token + file + " plus " + skill + token + " end";
  const draft = readComposerDocument(value);
  assert.equal(writeComposerDocument(draft.text, draft.references), value);
  assert.equal(composerClipboardText(token), quote.text);
  const saved = serializeComposer(value);
  const { text, quotes } = splitConversationQuotes(saved);
  assert.equal(text, "before〔1〕 @index.ts plus /skill:review 〔2〕 end");
  assert.equal(quotes.length, 2);
  assert.deepEqual(
    quotedParts(saved).parts.map((part) => part.quote),
    [quote, quote],
  );
  assert.equal(serializeComposer(savedComposerDocument(saved)), saved);
  assert.equal(serializeComposer("x" + token + "y").includes("@secret"), true);
});

test("collapse only the inherited path, even when its boundary is paginated", () => {
  const earlier = [{ entryId: "a", replyEntryId: "b" }, { entryId: "c" }];
  const messages = [{ entryId: "d" }, { entryId: "e" }];
  const page = { earlier, messages };
  assert.deepEqual(afterBranchPoint(page, "b"), { earlier: earlier.slice(1), messages });
  assert.deepEqual(afterBranchPoint(page, "d"), { earlier: [], messages: messages.slice(1) });
  assert.equal(afterBranchPoint(page, "missing"), undefined);
});
