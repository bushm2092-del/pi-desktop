export type PromptMention = { kind: "file" | "skill"; target: string };
export type PromptMentionRange = PromptMention & { from: number; to: number };

const mentionPattern =
  /((?:\/|@)skill:([a-z0-9][a-z0-9_-]*)|@("(?:[^"\\\u0000-\u001f]|\\["\\/bfnrt]|\\u[\da-fA-F]{4})*"|(?:(?!\/skill:)[^\s"@`<>])+))/gu;

export function parsePromptMentions(text: string): PromptMentionRange[] {
  const mentions: PromptMentionRange[] = [];
  for (const match of text.matchAll(mentionPattern)) {
    const from = match.index;
    const previous = text[from - 1];
    if (previous && !/[\s([{]/u.test(previous) && mentions.at(-1)?.to !== from) continue;
    const [, token, skill, path] = match;
    if (skill && /[\w-]/u.test(text[from + token.length] ?? "")) continue;
    const target = skill ?? (path.startsWith('"') ? (JSON.parse(path) as string) : path);
    if (target) mentions.push({ kind: skill ? "skill" : "file", target, from, to: from + token.length });
  }
  return mentions;
}

export function formatPromptMention({ kind, target }: PromptMention) {
  if (kind === "skill") return `/skill:${target}`;
  return /[\s"@\\`<>]|\/skill:|^skill:/u.test(target) ? `@${JSON.stringify(target)}` : `@${target}`;
}
