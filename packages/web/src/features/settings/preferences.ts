import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { defaultWorkspacePreferences, type MethodParams } from "@pi-desktop/protocol";
import { useRpc } from "../rpc/rpc-provider";
import { workspaceConnection } from "../rpc/workspaces";

export const preferencesKey = ["settings", "preferences"] as const;

function usePreferenceSource(scope: "active" | "local") {
  const rpc = useRpc();
  const cache = useQueryClient();
  const local = scope === "local" && rendererPlatform.kind !== "mobile" ? workspaceConnection(null) : undefined;
  return { rpc: local?.client ?? rpc, cache: local?.cache ?? cache };
}

export function usePreferences(scope: "active" | "local" = "active") {
  const { rpc, cache } = usePreferenceSource(scope);
  return useQuery({
    queryKey: preferencesKey,
    queryFn: () => rpc.request("settings.get", {}),
    placeholderData: defaultWorkspacePreferences,
  }, cache);
}

export function useUpdatePreferences(scope: "active" | "local" = "active") {
  const { rpc, cache } = usePreferenceSource(scope);
  return useMutation({
    scope: { id: "workspace-preferences" },
    mutationFn: (patch: MethodParams<"settings.update">) => rpc.request("settings.update", patch),
    onSuccess: async (preferences, patch) => {
      await cache.cancelQueries({ queryKey: preferencesKey });
      cache.setQueryData(preferencesKey, preferences);
      if (patch.codeModeEnabled !== undefined) void cache.invalidateQueries({ queryKey: ["mcp"] });
    },
  }, cache);
}
