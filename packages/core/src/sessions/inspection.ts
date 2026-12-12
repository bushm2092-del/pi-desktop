import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createAgentSession, SessionManager } from "@earendil-works/pi-coding-agent";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { splitConversationQuotes, type ExportFormat } from "@pi-desktop/protocol";
import { createModelRuntime } from "../chat/models.js";
import { CoreError } from "../errors.js";
import type { SessionRecord } from "../repository.js";
import { addMessageUsage } from "./message-usage.js";
import { sessionHistory } from "./history.js";
import { readSession, sessionResources, sessionSettings, sessionSnapshot } from "./pi-sessions.js";

async function inspect<Result>(
  manager: SessionManager,
  allowProject: boolean,
  action: (session: AgentSession) => Result | Promise<Result>,
) {
  const cwd = manager.getCwd();
  const { settingsManager, resourceLoader } = sessionResources(cwd, sessionSettings(cwd, allowProject));
  await resourceLoader.reload();
  const { session } = await createAgentSession({
    cwd,
    sessionManager: manager,
    settingsManager,
    resourceLoader,
    modelRuntime: await createModelRuntime(),
  });
  try {
    return await action(session);
  } finally {
    session.dispose();
  }
}

export function sessionUsage(record: SessionRecord) {
  return inspect(sessionSnapshot(record), record.projectId !== null, (session) => {
    const { tokens, contextUsage } = session.getSessionStats();
    // Match the usage counters in the transcript, excluding calls without reported usage.
    let recorded: ReturnType<typeof addMessageUsage>;
    for (const entry of session.sessionManager.getEntries()) {
      if (entry.type === "message" && entry.message.role === "assistant") {
        recorded = addMessageUsage(recorded, entry.message.usage);
      }
    }
    const promptTokens = tokens.input + tokens.cacheRead + tokens.cacheWrite;
    const compactionCount = session.sessionManager
      .getBranch()
      .filter(({ type }) => type === "compaction").length;
    return {
      calls: recorded?.calls ?? 0,
      reasoning: recorded?.reasoning,
      input: tokens.input,
      output: tokens.output,
      total: tokens.total,
      cacheRead: tokens.cacheRead,
      cacheWrite: tokens.cacheWrite,
      cacheHitRate: promptTokens > 0 ? tokens.cacheRead / promptTokens : null,
      contextTokens: contextUsage?.tokens ?? null,
      contextWindow: contextUsage?.contextWindow ?? null,
      compacted: compactionCount > 0,
      compactionCount,
    };
  });
}

export function exportFilename(title: string, format: ExportFormat) {
  const basename = title.replaceAll(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 70);
  return `${basename || "聊天"}.${format === "markdown" ? "md" : format}`;
}

export async function exportSession(record: SessionRecord, format: ExportFormat) {
  const manager = readSession(record);
  if (!manager) throw new CoreError("Conflict", "没有可导出的消息", "nothingToExport");
  if (format === "markdown") {
    const messages = sessionHistory(record.id, manager).messages;
    return (
      messages
        .map((message) => {
          const { text, quotes } = message.role === "user"
            ? splitConversationQuotes(message.content)
            : { text: message.content, quotes: [] };
          return [
            message.role === "user" ? "## 用户" : message.role === "extension" ? "## 扩展" : "## 助手",
            ...quotes.map((quote) => [quote.title, ...quote.text.split(/\r?\n/u)].map((line) => `> ${line}`).join("\n")),
            text,
            ...(message.images ?? []).map(({ mimeType, data }) => `![图片](data:${mimeType};base64,${data})`),
          ].join("\n\n");
        })
        .join("\n\n") + "\n"
    );
  }
  const directory = await mkdtemp(join(tmpdir(), "pi-desktop-export-"));
  try {
    const header = manager.getHeader();
    if (!header) throw new CoreError("Conflict", "没有可导出的消息", "nothingToExport");
    const snapshotPath = join(directory, "snapshot.jsonl");
    await writeFile(
      snapshotPath,
      [header, ...manager.getBranch()].map((entry) => JSON.stringify(entry)).join("\n") + "\n",
    );
    const snapshot = SessionManager.open(snapshotPath, directory, record.cwd);
    const path = join(directory, `session.${format}`);
    return await inspect(snapshot, record.projectId !== null, async (session) => {
      if (format === "html") await session.exportToHtml(path);
      else session.exportToJsonl(path);
      return readFile(path, "utf8");
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
