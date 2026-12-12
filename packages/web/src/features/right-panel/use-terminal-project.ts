import { useThreads } from "../threads/queries";
import { useWorkspaceStore } from "../workspace/store";

/** 当前会话所属项目，在首页则用新聊天选中的项目。 */
export function useTerminalProjectId() {
  const activeThreadId = useWorkspaceStore((state) => state.activeThreadId);
  const draftProjectId = useWorkspaceStore((state) => state.draftProjectId);
  const { data: threads = [] } = useThreads();
  if (!activeThreadId) return draftProjectId;
  return threads.find((thread) => thread.id === activeThreadId)?.projectId ?? null;
}
