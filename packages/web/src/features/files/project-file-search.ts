import { skipToken, useQuery } from "@tanstack/react-query";
import { useRpc } from "../rpc/rpc-provider";

export interface ProjectFilesScope {
  projectId: string | null;
  threadId?: string;
}

export function splitProjectFileSearch(input: string) {
  const normalized = input.trim().replaceAll("\\", "/").replace(/^\.\//, "");
  const segments = normalized.split("/");
  const filter = segments.pop() ?? "";
  const prefix = normalized.startsWith("/") ? "/" : "";
  const trail = segments
    .filter(Boolean)
    .map((_, index, folders) => prefix + folders.slice(0, index + 1).join("/"));
  return { trail, filter };
}

export function useProjectFiles(project: ProjectFilesScope | undefined, path: string, enabled = true) {
  const rpc = useRpc();
  return useQuery({
    queryKey: ["project-files", project?.projectId, project?.threadId, path],
    queryFn: project ? () => rpc.request("files.list", { ...project, path }) : skipToken,
    enabled,
    staleTime: 0,
  });
}
