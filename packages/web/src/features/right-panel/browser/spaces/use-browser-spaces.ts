import { useMemo } from "react";
import { useProjects } from "../../../projects/queries";
import { useThreads } from "../../../threads/queries";
import { useRightPanelStore } from "../../store";
import { useBrowserAgentStore } from "../browser-agent-store";
import { groupBrowserSpaces } from "./group-spaces";

export function useBrowserSpaces(threadId: string | null) {
  const panels = useRightPanelStore((state) => state.panels);
  const states = useBrowserAgentStore((state) => state.workspaces);
  const threads = useThreads();
  const projects = useProjects();
  const spaces = useMemo(
    () => groupBrowserSpaces(panels, states, threads.data ?? [], projects.data ?? [], threadId),
    [panels, states, threads.data, projects.data, threadId],
  );
  return {
    ...spaces,
    loading: threads.isPending || projects.isPending,
    error: threads.isError || projects.isError,
  };
}
