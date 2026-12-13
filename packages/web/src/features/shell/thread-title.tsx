import { FolderIcon } from "@/components/icons";
import { useProjects } from "../projects/queries";
import { useThreads } from "../threads/queries";
import { ThreadTaskIcon, ThreadTitleLabel } from "../threads/thread-title-label";
import { useWorkspaceStore } from "../workspace/store";

/** 标题栏左侧：当前会话所属项目图标和标题。 */
export function ThreadTitle({ compact }: { compact: boolean }) {
  const activeThreadId = useWorkspaceStore((state) => state.activeThreadId);
  const { data: threads = [] } = useThreads();
  const { data: projects = [] } = useProjects();
  const thread = threads.find((item) => item.id === activeThreadId);
  if (compact) {
    return (
      <div className="truncate text-center text-lg font-medium text-emphasis" title={thread?.title}>
        {thread?.board && <span className="me-1.5"><ThreadTaskIcon /></span>}
        {thread ? <ThreadTitleLabel title={thread.title} /> : "Pi Mobile"}
      </div>
    );
  }
  if (!thread) return null;
  const project = projects.find((item) => item.id === thread.projectId);
  return (
    <div className="min-w-0 flex-1 overflow-x-clip" data-app-shell-main-titlebar="true">
      <div className="flex items-center gap-2 ps-4 pe-3 text-sm text-default">
        <span className="shrink-0 text-tertiary" title={project?.name}>
          {thread.board ? <ThreadTaskIcon /> : <FolderIcon />}
        </span>
        <span className="min-w-0 truncate" title={thread.title}>
          <ThreadTitleLabel title={thread.title} />
        </span>
      </div>
    </div>
  );
}
