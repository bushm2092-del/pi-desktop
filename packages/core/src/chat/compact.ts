import type { SessionRecord } from "../repository.js";
import { CoreError } from "../errors.js";
import type { Skills } from "../resources/skills.js";
import { readSession } from "../sessions/pi-sessions.js";
import { createChatRuntime } from "./runtime.js";

export async function compactSession(
  record: SessionRecord,
  skills: Skills,
  signal: AbortSignal,
  instructions?: string,
) {
  const manager = readSession(record);
  if (!manager) throw new CoreError("Conflict", "会话没有可压缩的上下文", "compactionFailed");
  const runtime = await createChatRuntime(manager, record.cwd, {}, { skills, projectId: record.projectId });
  const { session } = runtime;
  const abort = () => session.abortCompaction();
  try {
    if (signal.aborted) return { canceled: true };
    if (!session.model) throw new CoreError("ModelUnavailable", "没有可用模型", "noModelAvailable");
    signal.addEventListener("abort", abort, { once: true });
    try {
      await session.compact(instructions);
      return { canceled: false };
    } catch (error) {
      if (signal.aborted) return { canceled: true };
      throw new CoreError(
        "Conflict",
        error instanceof Error ? error.message : "无法压缩会话",
        "compactionFailed",
      );
    }
  } finally {
    signal.removeEventListener("abort", abort);
    await runtime.dispose();
  }
}
