import type { Message } from "@pi-desktop/protocol";
import { isCompletedFileEdit } from "../../conversation/file-changes";

export type ChangeRange = "last" | "all";

export interface ChangedFile {
  path: string;
  label: string;
  added: number;
  removed: number;
  messageId: string;
  patches: { key: string; patch: string }[];
}

function workspaceLabel(path: string, root?: string) {
  const slashPath = path.replaceAll("\\", "/");
  const base = root?.replaceAll("\\", "/").replace(/\/+$/u, "");
  const prefix = base ? `${base}/` : "";
  const sameRoot =
    prefix &&
    (/^[a-z]:\//iu.test(prefix)
      ? slashPath.toLowerCase().startsWith(prefix.toLowerCase())
      : slashPath.startsWith(prefix));
  return sameRoot ? slashPath.slice(prefix.length) : slashPath.replace(/^(?:\.\/)+/u, "");
}

export function changedFiles(messages: readonly Message[], range: ChangeRange, root?: string) {
  const files = new Map<string, ChangedFile>();
  const start =
    range === "last"
      ? Math.max(
          0,
          messages.findLastIndex(({ role }) => role === "user"),
        )
      : 0;
  for (let index = start; index < messages.length; index += 1) {
    const message = messages[index]!;
    if (message.role !== "assistant") continue;
    for (const tool of message.tools ?? []) {
      if (!isCompletedFileEdit(tool)) continue;
      const label = workspaceLabel(tool.path, root);
      const key = root && /^[a-z]:[\\/]/iu.test(root) ? label.toLowerCase() : label;
      const file = files.get(key) ?? {
        path: tool.path,
        label,
        added: 0,
        removed: 0,
        messageId: message.id,
        patches: [],
      };
      file.added += tool.diff.added;
      file.removed += tool.diff.removed;
      file.messageId = message.id;
      if (tool.patch) file.patches.push({ key: `${message.id}:${tool.id}`, patch: tool.patch });
      files.set(key, file);
    }
  }
  return [...files.values()];
}
