import { useLingui } from "@lingui/react/macro";
import { useMemo } from "react";
import type { Project, Thread } from "@pi-desktop/protocol";
import { useProjects } from "../../projects/queries";
import { useThreads } from "../../threads/queries";

export interface ArchivedGroup {
  key: string;
  name: string;
  threads: Thread[];
}

export interface ArchivedFilters {
  query: string;
  kind: string;
  project: string;
}

export const NO_PROJECT = "none";

function matches(thread: Thread, { query, kind, project }: ArchivedFilters) {
  if (kind === "pinned" && !thread.pinned) return false;
  if (project === NO_PROJECT ? thread.projectId !== null : project !== "all" && thread.projectId !== project) {
    return false;
  }
  return thread.title.toLowerCase().includes(query.trim().toLowerCase());
}

/** 已归档的聊天按项目分组，无项目的排最后。 */
export function useArchivedGroups(filters: ArchivedFilters) {
  const { t } = useLingui();
  const unassigned = t`Without a project`;
  const threads = useThreads();
  const projects = useProjects();
  const projectList: Project[] = projects.data ?? [];
  const groups = useMemo(() => {
    const archived = (threads.data ?? [])
      .filter((thread) => thread.archived && matches(thread, filters))
      .sort((a, b) => b.updatedAt - a.updatedAt);
    const result: ArchivedGroup[] = projectList
      .map((project) => ({
        key: project.id,
        name: project.name,
        threads: archived.filter((thread) => thread.projectId === project.id),
      }))
      .filter((group) => group.threads.length);
    const loose = archived.filter((thread) => thread.projectId === null);
    return loose.length ? [...result, { key: NO_PROJECT, name: unassigned, threads: loose }] : result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threads.data, projects.data, filters.query, filters.kind, filters.project, unassigned]);
  return { groups, projects: projectList, isLoading: threads.isLoading, error: threads.error };
}
