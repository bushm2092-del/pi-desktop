import { formatPromptMention, parsePromptReferenceText, type PromptMention } from "@pi-desktop/protocol";

export interface DraftReference {
  path: string;
  kind?: PromptMention["kind"];
  offset: number;
}

// Selected references are atomic editor tokens. The draft keeps their offsets
// separately so the same document can be copied or sent as readable text.
const mentionPattern = /\uFFFC([@/])("(?:[^"\\\u0000-\u001f]|\\["\\/bfnrt]|\\u[\da-fA-F]{4})*")\uFFFC/gu;

export function encodeMention({ kind, target }: PromptMention) {
  const encoded = JSON.stringify(target).replaceAll("\uFFFC", "\\ufffc");
  return `\uFFFC${kind === "skill" ? "/" : "@"}${encoded}\uFFFC`;
}

export function editorMentions(value: string) {
  return Array.from(value.matchAll(mentionPattern), (match) => ({
    kind: match[1] === "/" ? ("skill" as const) : ("file" as const),
    target: JSON.parse(match[2]) as string,
    from: match.index,
    to: match.index + match[0].length,
  }));
}

export function maskEditorMentions(value: string) {
  return value.replace(mentionPattern, (match) => "\uFFFC" + " ".repeat(match.length - 1));
}

export function composerClipboardText(value: string) {
  return value.replace(mentionPattern, (match, sigil: string, target: string, offset: number) => {
    const token = formatPromptMention({ kind: sigil === "/" ? "skill" : "file", target: JSON.parse(target) });
    const before = value[offset - 1];
    const after = value[offset + match.length];
    return `${before && !/\s/u.test(before) ? " " : ""}${token}${after && !/[\s\uFFFC]/u.test(after) ? " " : ""}`;
  });
}

export function writeComposerDocument(text: string, references: readonly DraftReference[]) {
  let value = "";
  let cursor = 0;
  for (const { path, offset, kind = "file" } of references) {
    const position = Math.min(offset, text.length);
    value += text.slice(cursor, position) + encodeMention({ kind, target: path });
    cursor = position;
  }
  return value + text.slice(cursor);
}

export function readComposerDocument(value: string) {
  let text = "";
  let cursor = 0;
  const references = editorMentions(value).map(({ kind, target, from, to }) => {
    text += value.slice(cursor, from);
    cursor = to;
    return { path: target, kind, offset: text.length };
  });
  return { text: text + value.slice(cursor), references };
}

/** Restore saved user-facing references as atomic chips, including a trailing skill. */
export function savedComposerDocument(content: string) {
  const { text, mentions } = parsePromptReferenceText(content);
  let cursor = 0;
  let value = "";
  for (const mention of mentions) {
    value += text.slice(cursor, mention.from) + encodeMention(mention);
    cursor = mention.to;
  }
  return value + text.slice(cursor);
}
