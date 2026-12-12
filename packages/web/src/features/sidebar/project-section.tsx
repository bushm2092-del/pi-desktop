import { useLingui } from "@lingui/react/macro";
import type { Project } from "@pi-desktop/protocol";
import type { ListedThread } from "../threads/queries";
import { useWorkspaceStore } from "../workspace/store";
import { ProjectItem } from "./project-item";
import { ShowMoreRow } from "./show-more-row";
import { ThreadRows, type ChildThreads } from "./thread-rows";

/** 折叠状态下每个项目最多展示的聊天数。 */
const COLLAPSED_THREAD_COUNT = 5;

const rowDivider = "after:block after:h-px after:content-[''] last:after:hidden";

export function ProjectRow({ project, threads, childrenByParent }: {
  project: Project;
  threads: ListedThread[];
  childrenByParent: ChildThreads;
}) {
  const { t } = useLingui();
  const expanded = useWorkspaceStore((state) => state.expandedProjects[project.id]);
  const fullyShown = useWorkspaceStore((state) => Boolean(state.fullyShownProjects[project.id]));
  const activeThreadId = useWorkspaceStore((state) => state.activeThreadId);
  const setProjectsExpanded = useWorkspaceStore((state) => state.setProjectsExpanded);
  const startNewChat = useWorkspaceStore((state) => state.startNewChat);
  const showAllThreads = useWorkspaceStore((state) => state.showAllThreads);

  const activeIndex = threads.findIndex((thread) => thread.id === activeThreadId);
  const open = expanded ?? activeIndex >= 0;
  const visible = fullyShown ? threads : threads.slice(0, COLLAPSED_THREAD_COUNT);
  if (!fullyShown && activeIndex >= COLLAPSED_THREAD_COUNT) visible.push(threads[activeIndex]!);
  const hasMore = visible.length < threads.length;

  return (
    <div className={rowDivider} role="listitem">
      <ProjectItem
        project={project}
        open={open}
        current={!open && activeIndex >= 0}
        onToggle={() => setProjectsExpanded([project.id], !open)}
        onNewChat={() => {
          startNewChat(project.id);
          if (!open) setProjectsExpanded([project.id], true);
        }}
      >
        <ThreadRows threads={visible} childrenByParent={childrenByParent} nested hideLastDivider={hasMore} />
        {threads.length === 0 ? (
          <div role="listitem" className="px-8 py-1 text-base text-tertiary select-none">
            {t`No chats`}
          </div>
        ) : null}
        {hasMore ? <ShowMoreRow onClick={() => showAllThreads(project.id)} /> : null}
      </ProjectItem>
    </div>
  );
}
