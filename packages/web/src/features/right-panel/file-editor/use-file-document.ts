import { ApplicationError, maxFileEditBytes, type MethodResult } from "@pi-desktop/protocol";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useRpc } from "../../rpc/rpc-provider";
import type { FileTab } from "../store";

interface Draft {
  base: string;
  revision: string;
  content: string;
}

export function useFileDocument(tab: FileTab, active: boolean) {
  const rpc = useRpc();
  const cache = useQueryClient();
  const scope = { projectId: tab.projectId, threadId: tab.threadId, path: tab.path };
  const key = ["file-preview", tab.projectId, tab.threadId, tab.path] as const;
  const [draft, setDraft] = useState<Draft>();
  const file = useQuery({
    queryKey: key,
    queryFn: () => rpc.request("files.read", scope),
    enabled: active,
    refetchOnWindowFocus: !draft,
  });
  const save = useMutation({
    mutationFn: async ({ content, revision }: Draft) => {
      if (new TextEncoder().encode(content).length > maxFileEditBytes)
        throw new ApplicationError("fileEditTooLarge", "File is too large to edit");
      await cache.cancelQueries({ queryKey: key, exact: true });
      return rpc.request("files.write", { ...scope, content, revision });
    },
    onSuccess: ({ revision }, { content }) => {
      cache.setQueryData<MethodResult<"files.read">>(key, { content, revision, truncated: false });
      setDraft(undefined);
    },
  });

  function change(content: string) {
    const { content: base, revision } = file.data ?? {};
    if (base === undefined || !revision) return;
    setDraft((current) => {
      const original = current ?? { base, revision };
      return content === original.base ? undefined : { ...original, content };
    });
  }

  async function reload() {
    const result = await file.refetch();
    if (result.isSuccess) {
      setDraft(undefined);
      save.reset();
    }
  }

  return {
    file,
    editable: Boolean(file.data?.revision),
    content: draft?.content ?? file.data?.content ?? "",
    dirty: Boolean(draft),
    saving: save.isPending,
    saveError: save.error,
    change,
    reload,
    save: () => {
      if (draft && !save.isPending && !file.isFetching) save.mutate(draft);
    },
  };
}
