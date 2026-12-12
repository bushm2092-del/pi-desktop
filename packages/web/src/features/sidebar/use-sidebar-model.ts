import { useMemo } from "react";
import type { Project } from "@pi-desktop/protocol";
import { useProjects } from "../projects/queries";
import { useThreads, type ListedThread } from "../threads/queries";

const emptyProjects: Project[] = [];
const emptyThreads: ListedThread[] = [];

export interface PartitionGroup {
  partition: string | null;
  projects: Project[];
}

/** 把服务端数据整理成侧栏需要的分组。 */
export function useSidebarModel() {
  const { data: projects = emptyProjects } = useProjects();
  const threadQuery = useThreads();
  const threads = threadQuery.data ?? emptyThreads;

  const model = useMemo(() => {
    const live = threads.filter((thread) => !thread.archived);
    const liveIds = new Set(live.map(({ id }) => id));
    const childrenByParent = new Map<string, ListedThread[]>();
    const roots = live.filter((thread) => {
      const parent = thread.parentThreadId;
      if (!parent || !liveIds.has(parent)) return true;
      const children = childrenByParent.get(parent) ?? [];
      children.push(thread);
      childrenByParent.set(parent, children);
      return false;
    });
    const byProject = new Map<string, ListedThread[]>();
    for (const thread of roots) {
      if (!thread.projectId) continue;
      const group = byProject.get(thread.projectId);
      if (group) group.push(thread);
      else byProject.set(thread.projectId, [thread]);
    }

    const partitions = new Map<string | null, Project[]>();
    for (const project of projects.filter((item) => !item.pinned)) {
      const group = partitions.get(project.partition);
      if (group) group.push(project);
      else partitions.set(project.partition, [project]);
    }
    const groups: PartitionGroup[] = [...partitions]
      .map(([partition, items]) => ({ partition, projects: items }))
      .sort((a, b) =>
        a.partition === null ? -1 : b.partition === null ? 1 : a.partition.localeCompare(b.partition, "zh"),
      );

    return {
      byProject,
      childrenByParent,
      pinnedProjects: projects.filter((project) => project.pinned),
      pinnedThreads: roots.filter((thread) => thread.pinned),
      projectGroups: groups,
      recentThreads: roots.filter((thread) => thread.projectId === null && !thread.pinned),
      projects,
      threads: live,
    };
  }, [projects, threads]);

  return { ...model, threadQuery };
}
