import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { MethodParams } from "@pi-desktop/protocol";
import { useRemoteHosts } from "../remote/remote-hosts";
import { useRpc } from "../rpc/rpc-provider";
import { modelChoiceFor, HOME_DRAFT_KEY, useWorkspaceStore } from "../workspace/store";
import { defaultModelKey, sameModel } from "./models";

export type ModelDefaultsChange = MethodParams<"models.updateDefault">["change"];
export type SaveModelDefault = (change: ModelDefaultsChange) => Promise<void>;

export function useModelDefaults(projectId: string | null, draftKey: string) {
  const rpc = useRpc();
  const cache = useQueryClient();

  return useMutation({
    scope: { id: "model-defaults" },
    mutationFn: async (change: ModelDefaultsChange) => {
      const revision = useRemoteHosts.getState().revision;
      const effective = await rpc.request("models.updateDefault", { projectId, change });
      if (useRemoteHosts.getState().revision !== revision) return;
      cache.setQueryData(defaultModelKey(projectId), effective);
      const workspace = useWorkspaceStore.getState();
      if (
        workspace.activeThreadId !== null ||
        (draftKey === HOME_DRAFT_KEY && workspace.draftProjectId !== projectId)
      )
        return;

      // A trusted project can override the global settings. Keep the user's explicit choice for this draft.
      const matches = sameModel(effective, change.model);
      const current = modelChoiceFor(workspace, draftKey);
      workspace.setModelChoice(
        draftKey,
        change.kind === "model"
          ? { model: matches ? null : change.model, effort: null }
          : {
              model: current.model,
              effort:
                matches && effective?.thinkingLevel === change.thinkingLevel ? null : change.thinkingLevel,
            },
      );
    },
  });
}
