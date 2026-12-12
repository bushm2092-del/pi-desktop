import { formatPromptMention, parsePromptMentions } from "./prompt-mentions.js";

const fileReferenceHeading = "引用的文件";
const fileReferenceHeader = /(?:^|\r?\n\r?\n| +)引用的文件(?=\r?\n- "| - ")/gu;
const expandedSkill =
  /^<skill name="([a-z0-9][a-z0-9_-]*)" location="[^"\r\n]+">\r?\nReferences are relative to [^\r\n]+\.\r?\n[\s\S]*?\r?\n<\/skill>(?:\r?\n\r?\n|$)/u;

export function formatPromptFileReferences(paths: readonly string[]) {
  return paths.length
    ? `\n\n${fileReferenceHeading}\n${paths.map((path) => `- ${JSON.stringify(path)}`).join("\n")}`
    : "";
}

export function parsePromptReferenceText(content: string) {
  const text = normalizePromptReferences(content);
  return { text, mentions: parsePromptMentions(text) };
}

function normalizePromptReferences(content: string) {
  const footer = readPromptFileReferences(content);
  let text = footer ? content.slice(0, footer.from) : content;
  // Pi can persist the expanded skill prompt in place of the slash command.
  const skill = expandedSkill.exec(text);
  if (skill) text = [`/skill:${skill[1]}`, text.slice(skill[0].length)].filter(Boolean).join(" ");
  if (!footer) return text;
  const files = footer.paths.map((target) => formatPromptMention({ kind: "file", target }));
  return [text, ...files].filter(Boolean).join(" ");
}

function readPromptFileReferences(content: string) {
  // Session titles may store the footer with its line breaks collapsed to spaces.
  const header = Array.from(content.matchAll(fileReferenceHeader)).at(-1);
  if (!header) return;
  const entries = content
    .slice(header.index + header[0].length)
    .split(/\r?\n| (?=- ")/u)
    .slice(1);
  try {
    const paths = entries.map((entry): unknown => entry.startsWith('- "') && JSON.parse(entry.slice(2)));
    if (paths.every((path): path is string => typeof path === "string" && path.length > 0)) {
      return { from: header.index, paths };
    }
  } catch {
    // A malformed footer stays visible as text.
  }
}
