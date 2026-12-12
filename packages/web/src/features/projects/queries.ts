import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { reorderIds, type DropPosition } from "@pi-desktop/ui/lib/use-drag-reorder";
import type { MethodParams, Project } from "@pi-desktop/protocol";
import type { RemoteHost } from "../remote/remote-hosts";
import { switchWorkspace } from "../remote/switch-workspace";
import { workspaceConnection } from "../rpc/workspaces";
import { useRpc } from "../rpc/rpc-provider";
import { useWorkspaceStore } from "../workspace/store";
import { threadsKey } from "../threads/queries";

export const projectsKey = ["projects"] as const;
export const partitionsKey = ["partitions"] as const;

export function useProjects() {
  const rpc = useRpc();
  return useQuery({ queryKey: projectsKey, queryFn: () => rpc.request("projects.list", {}) });
}

export function usePartitions() {
  const rpc = useRpc();
  return useQuery({ queryKey: partitionsKey, queryFn: () => rpc.request("partitions.list", {}) });
}

export function useCreateProject(host: RemoteHost | null) {
  const { client: rpc, cache: queryClient } = workspaceConnection(host);
  return useMutation({
    mutationFn: (params: MethodParams<"projects.create">) => rpc.request("projects.create", params),
    onSuccess: (project) => {
      queryClient.setQueryData<Project[]>(projectsKey, (list = []) => [project, ...list]);
      void queryClient.invalidateQueries({ queryKey: threadsKey });
      void queryClient.invalidateQueries({ queryKey: partitionsKey });
      switchWorkspace(host);
      useWorkspaceStore.getState().set({ draftProjectId: project.id });
    },
  });
}

export function useUpdateProject() {
  const rpc = useRpc();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (params: MethodParams<"projects.update">) => rpc.request("projects.update", params),
    onSuccess: (project) => {
      queryClient.setQueryData<Project[]>(projectsKey, (list = []) =>
        list.map((item) => (item.id === project.id ? project : item)),
      );
      void queryClient.invalidateQueries({ queryKey: partitionsKey });
    },
  });
}

export function useRemoveProject() {
  const rpc = useRpc();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => rpc.request("projects.remove", { id }),
    onSuccess: (_result, id) => {
      queryClient.setQueryData<Project[]>(projectsKey, (list = []) => list.filter((item) => item.id !== id));
      void queryClient.invalidateQueries({ queryKey: threadsKey });
      void queryClient.invalidateQueries({ queryKey: partitionsKey });
      const store = useWorkspaceStore.getState();
      if (store.draftProjectId === id) store.set({ draftProjectId: null });
    },
  });
}

export function useRevealProject() {
  const rpc = useRpc();
  return useMutation({ mutationFn: (id: string) => rpc.request("projects.reveal", { id }) });
}

export function usePickFolder(host: RemoteHost | null) {
  const rpc = workspaceConnection(host).client;
  return useMutation({ mutationFn: () => rpc.request("folders.pick", {}) });
}

export function useProjectOrder() {
  const rpc = useRpc();
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: "project-order" },
    mutationFn: async ({
      sourceId,
      destinationId,
      position,
    }: {
      sourceId: string;
      destinationId: string;
      position: DropPosition;
    }) => {
      const projects = queryClient.getQueryData<Project[]>(projectsKey) ?? [];
      const ids = reorderIds(
        projects.map(({ id }) => id),
        sourceId,
        destinationId,
        position,
      );
      const byId = new Map(projects.map((project) => [project.id, project]));
      queryClient.setQueryData(projectsKey, ids.map((id) => byId.get(id)!));
      await rpc.request("projects.reorder", { ids });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: projectsKey }),
  });
}
