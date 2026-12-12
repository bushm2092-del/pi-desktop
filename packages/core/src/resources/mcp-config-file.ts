import { randomUUID } from "node:crypto";
import { closeSync, linkSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export function mcpConfigPath(path: string) {
  try {
    return realpathSync(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return path;
    throw error;
  }
}

export function readMcpConfigFile(path: string) {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

export function editMcpConfigFile(path: string, before: string | undefined, edit: (draft: string) => void) {
  const directory = dirname(path);
  mkdirSync(directory, { recursive: true });
  const draft = join(directory, `.mcp-${randomUUID()}.json`);
  const fd = openSync(draft, "wx", 0o600);
  try {
    try {
      writeFileSync(fd, before ?? "{}");
    } finally {
      closeSync(fd);
    }
    edit(draft);
    if (readMcpConfigFile(path) !== before) throw new Error("MCP configuration changed during the edit");
    if (before === undefined) linkSync(draft, path);
    else renameSync(draft, path);
  } finally {
    try {
      rmSync(draft, { force: true });
    } catch {
      // Keep the committed result if draft cleanup fails.
    }
  }
}
