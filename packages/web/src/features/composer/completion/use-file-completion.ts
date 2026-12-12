import { useEffect, useState } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { useProjectFiles, type ProjectFilesScope } from "../../files/project-file-search";
import { useRpc } from "../../rpc/rpc-provider";

export function useFileCompletion(scope: ProjectFilesScope | undefined, query: string | undefined) {
  const rpc = useRpc();
  const [debounced, setDebounced] = useState(query);
  const directory = query === "" || query?.endsWith("/") ? (query?.replace(/\/$/u, "") ?? "") : undefined;
  const directoryEntries = useProjectFiles(scope, directory ?? "", directory !== undefined);
  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query), 150);
    return () => clearTimeout(handle);
  }, [query]);
  const searchInput =
    scope && directory === undefined && query === debounced && query?.trim()
      ? { ...scope, query, includeHidden: query.startsWith(".") }
      : undefined;
  const search = useQuery({
    queryKey: ["composer-files", scope?.projectId, scope?.threadId, debounced],
    queryFn: searchInput ? () => rpc.request("files.search", searchInput) : skipToken,
  });

  if (!scope || query === undefined) return { items: [], pending: false, error: null };
  if (directory === undefined) {
    return {
      items: query === debounced ? (search.data?.entries ?? []) : [],
      pending: !!query.trim() && (query !== debounced || search.isPending),
      error: query === debounced ? search.error : null,
    };
  }
  return {
    items:
      directoryEntries.data?.map((entry) => ({
        ...entry,
        relativePath: directory ? `${directory}/${entry.name}` : entry.name,
      })) ?? [],
    pending: directoryEntries.isPending,
    error: directoryEntries.error,
  };
}
