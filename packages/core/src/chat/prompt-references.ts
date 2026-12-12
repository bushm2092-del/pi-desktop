import { readFile } from "node:fs/promises";
import { stripFrontmatter } from "@earendil-works/pi-coding-agent";
import { formatConversationQuotes, formatPromptFileReferences, parsePromptMentions, splitConversationQuotes } from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import { projectPath, resolveProjectReference } from "../projects/project-files.js";
import type { Skills } from "../resources/skills.js";

export async function resolvePromptReferences(
  input: string,
  references: readonly string[],
  scope: { cwd: string; projectId: string | null },
  skills: Skills,
) {
  const { text, quotes } = splitConversationQuotes(input);
  const resolved = await resolveFileAndSkillReferences(text, references, scope, skills);
  if (!quotes.length) return resolved;
  const excerpts = quotes.map(({ title, text }) => ({ title, excerpt: text }));
  return {
    prompt: `${resolved.prompt}\n\nQuoted conversation excerpts for reference:\n${JSON.stringify(excerpts, null, 2)}`,
    source: formatConversationQuotes(resolved.source, quotes),
  };
}

async function resolveFileAndSkillReferences(
  text: string,
  references: readonly string[],
  { cwd, projectId }: { cwd: string; projectId: string | null },
  skills: Skills,
) {
  const mentions = parsePromptMentions(text);
  if (!mentions.length && !references.length) return { prompt: text, source: text };

  const names = new Set(mentions.filter(({ kind }) => kind === "skill").map(({ target }) => target));
  const files = new Set(mentions.filter(({ kind }) => kind === "file").map(({ target }) => target));
  const root = files.size || references.length ? await projectPath(cwd, "") : undefined;
  const resolvedFiles = new Map<string, string>();
  if (root) {
    for (const target of new Set([...references, ...files])) {
      try {
        resolvedFiles.set(target, await resolveProjectReference(root, target));
      } catch (error) {
        if (!(
          error instanceof CoreError &&
          error.issue === "fileUnavailable" &&
          !references.includes(target)
        ))
          throw error;
      }
    }
  }

  const resolvedSkills = new Map<string, string>();
  if (names.size) {
    for (const [name, { filePath, baseDir }] of await skills.resolveReferences(cwd, projectId, names)) {
      const body = stripFrontmatter(await readFile(filePath, "utf8")).trim();
      resolvedSkills.set(
        name,
        `<skill name="${name}" location="${filePath}">\nReferences are relative to ${baseDir}.\n${body}\n</skill>`,
      );
    }
  }

  let cursor = 0;
  let prompt = "";
  const inlineFiles = new Set<string>();
  for (const { kind, target, from, to } of mentions) {
    const file = kind === "file" ? resolvedFiles.get(target) : undefined;
    if (file) inlineFiles.add(file);
    const replacement = kind === "file" ? file && JSON.stringify(file) : resolvedSkills.get(target);
    if (!replacement) continue;
    prompt += text.slice(cursor, from) + (kind === "skill" ? `\n\n${replacement}\n\n` : replacement);
    cursor = to;
  }
  prompt += text.slice(cursor);
  const remainingFiles = [...new Set(references.map((path) => resolvedFiles.get(path)!))].filter(
    (path) => !inlineFiles.has(path),
  );
  const footer = formatPromptFileReferences(remainingFiles);
  return { prompt: prompt.trim() + footer, source: text + footer };
}
