import { useQuery } from "@tanstack/react-query";
import { useRpc } from "../../rpc/rpc-provider";

export const mcpQueryKey = (projectId: string | null, threadId?: string) =>
  ["mcp", projectId, threadId] as const;
export const skillsQueryKey = (projectId: string | null, threadId?: string) =>
  ["skills", projectId, threadId] as const;

export function useMcpServers(projectId: string | null, threadId?: string) {
  const rpc = useRpc();
  return useQuery({
    queryKey: mcpQueryKey(projectId, threadId),
    queryFn: () => rpc.request("mcp.list", { projectId, threadId }),
    staleTime: 0,
  });
}

export function useDiscoveredSkills(projectId: string | null, threadId?: string) {
  const rpc = useRpc();
  return useQuery({
    queryKey: skillsQueryKey(projectId, threadId),
    queryFn: () => rpc.request("skills.list", { projectId, threadId }),
    staleTime: 0,
  });
}
