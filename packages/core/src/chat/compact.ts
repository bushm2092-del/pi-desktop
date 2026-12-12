import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { CoreError } from "../errors.js";

export async function compactSession(session: AgentSession, signal: AbortSignal, instructions?: string) {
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
  }
}
