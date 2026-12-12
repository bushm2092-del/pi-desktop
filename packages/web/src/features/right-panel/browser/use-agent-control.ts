import { useThreads } from "@/features/threads/queries";
import { useBrowserAgentStore } from "./browser-agent-store";

/**
 * 标签页的控制权，和 Ego 一样跟随 Agent 这一轮任务而不是单次操作：
 * Agent 运行期间一直是 agent；用户接管后是 user；任务结束或标签页没有共享时为 off。
 */
export function useAgentControl(tabId: string, threadId: string) {
  const running = useThreads().data?.some((thread) => thread.id === threadId && thread.running) ?? false;
  const browserId = useBrowserAgentStore((store) => store.tabs.get(tabId));
  const state = useBrowserAgentStore((store) => (browserId ? store.workspaces.get(browserId) : undefined));
  const mode = !browserId || state?.ownership === "user" ? "off" : state?.ownership === "agentDelegatedToUser" ? "user" : running ? "agent" : "off";
  return { mode, browserId, reason: state?.reason } as const;
}
