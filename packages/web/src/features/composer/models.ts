import type { MessageDescriptor } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { useQuery } from "@tanstack/react-query";
import type { MethodResult, ModelSelection, ThinkingLevel } from "@pi-desktop/protocol";
import { useRpc } from "../rpc/rpc-provider";

export const effortLabel: Record<ThinkingLevel, MessageDescriptor> = {
  off: msg`Off`,
  minimal: msg`Minimal`,
  low: msg`Low`,
  medium: msg`Medium`,
  high: msg`High`,
  xhigh: msg`Very high`,
  max: msg`Maximum`,
};

export function useModels(threadId?: string) {
  const rpc = useRpc();
  return useQuery({ queryKey: threadId ? ["models", "catalog", threadId] : ["models"], queryFn: () => rpc.request("models.list", {threadId}) });
}

export const threadModelKey = (threadId: string) => ["models", "thread", threadId] as const;
export const defaultModelKey = (projectId: string | null) => ["models", "default", projectId] as const;

export function sameModel(selection: ModelSelection | null | undefined, model: ModelSelection) {
  return selection?.provider === model.provider && selection.id === model.id;
}

export function useAutomaticModel(projectId: string | null, threadId?: string) {
  const rpc = useRpc();
  return useQuery<MethodResult<"models.default">>({
    queryKey: threadId ? threadModelKey(threadId) : defaultModelKey(projectId),
    queryFn: () =>
      threadId ? rpc.request("threads.model", { threadId }) : rpc.request("models.default", { projectId }),
    staleTime: 0,
  });
}
