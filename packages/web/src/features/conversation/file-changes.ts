import type { ToolActivity } from "@pi-desktop/protocol";
import type { FileChange } from "@pi-desktop/ui/components/file-changes-card";

export function isCompletedFileEdit(tool: ToolActivity): tool is ToolActivity & {
  path: string;
  diff: NonNullable<ToolActivity["diff"]>;
} {
  return Boolean(tool.path && tool.diff && tool.status === "done");
}

/** 把一轮里的 edit / write 工具按文件汇总，同一文件的多次改动累加。 */
export function collectFileChanges(tools: readonly ToolActivity[]): FileChange[] {
  const files = new Map<string, FileChange>();
  for (const tool of tools) {
    if (!isCompletedFileEdit(tool)) continue;
    const { path, diff } = tool;
    const file = files.get(path) ?? { path, added: 0, removed: 0 };
    file.added += diff.added;
    file.removed += diff.removed;
    files.set(path, file);
  }
  return [...files.values()];
}
