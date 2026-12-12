import { useEffect, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useLingui } from "@lingui/react/macro";
import type { MethodParams, PackageItem } from "@pi-desktop/protocol";
import { toast } from "@pi-desktop/ui/components/toast";
import { useRpc } from "../../rpc/rpc-provider";
import { useTerminalProjectId } from "../../right-panel/use-terminal-project";
import { useProjects } from "../../projects/queries";

export type Change = MethodParams<"packages.change">;

export function useCatalog(text: string) {
  const rpc = useRpc();
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const result = useInfiniteQuery({
    queryKey: ["packages", "catalog", query],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => rpc.request("packages.catalog", { query, page: pageParam }),
    getNextPageParam: (last, pages) => (last.more ? pages.length : undefined),
    staleTime: 300000,
    retry: false,
  });
  const rows = new Map<string, PackageItem>();
  for (const page of result.data?.pages ?? [])
    for (const item of page.items) {
      const old = rows.get(item.name);
      if (!old || item.origin === "pi") rows.set(item.name, item);
    }
  return { result, items: [...rows.values()], waiting: text.trim() !== query };
}

export function usePackages() {
  const rpc = useRpc();
  const { t } = useLingui();
  const cache = useQueryClient();
  const projectId = useTerminalProjectId();
  const project = useProjects().data?.find((p) => p.id === projectId);
  const [progress, setProgress] = useState<string>();
  const [checking, setChecking] = useState(false);
  const [pending, setPending] = useState<Change>();
  const key = ["packages", "installed", projectId, checking];
  const installed = useQuery({
    queryKey: key,
    queryFn: () => rpc.request("packages.installed", { projectId, check: checking }),
    retry: false,
    staleTime: 30000,
  });
  useEffect(() => {
    const off = rpc.on("packages.changed", () => {
      for (const queryKey of [["packages", "installed"], ["skills"], ["composer-commands"]])
        void cache.invalidateQueries({ queryKey });
    });
    const stop = rpc.on("packages.progress", (e) => setProgress(e.running ? e.name : undefined));
    return () => {
      off();
      stop();
    };
  }, [rpc, cache]);
  const change = useMutation({
    mutationFn: (params: Change) => rpc.request("packages.change", params),
    onSuccess: () => {
      setPending(undefined);
      toast.success(t`Pi packages updated. Busy chats will load changes on their next turn.`);
    },
  });
  return {
    installed,
    project,
    projectId,
    checking,
    check: () => (checking ? void installed.refetch() : setChecking(true)),
    progress: progress ?? (change.isPending ? change.variables.name : undefined),
    change,
    pending,
    ask: (name: string, action: Change["action"], scope: Change["scope"] = "user") => {
      change.reset();
      setPending({ name, action, scope, projectId: scope === "project" ? projectId : null });
    },
    dismiss: () => {
      if (!change.isPending) setPending(undefined);
    },
  };
}
export type Management = ReturnType<typeof usePackages>;
