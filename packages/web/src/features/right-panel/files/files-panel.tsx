import { useLingui } from "@lingui/react/macro";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import { useRightPanelStore, type FilesTab } from "../store";
import { FileTree } from "./file-tree";
import { FilesToolbar } from "./files-toolbar";
import { SearchResultTree } from "./search-result-tree";
import css from "./files-panel.module.css";

export function FilesPanel({
  tab,
  active,
  selectedFile,
}: {
  tab: Pick<FilesTab, "projectId" | "threadId">;
  active: boolean;
  selectedFile?: string;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const { projectId, threadId } = tab;
  const scope = { projectId, threadId };
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [current, setCurrent] = useState<string>();
  const [searchOpen, setSearchOpen] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [query, setQuery] = useState("");
  const [readyQuery, setReadyQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const search = searchOpen ? query.trim() : "";
  const searching = Boolean(search);
  const root = useQuery({
    queryKey: ["file-root", projectId, threadId],
    queryFn: () => rpc.request("files.root", scope),
    enabled: active,
  });
  const path = root.data?.path;
  useEffect(() => {
    if (!path || !selectedFile) return;
    const slash = path.includes("\\") ? "\\" : "/";
    const prefix = path.endsWith(slash) ? path : path + slash;
    if (!selectedFile.startsWith(prefix)) return;
    const folders = selectedFile.slice(prefix.length).split(slash).slice(0, -1);
    setExpanded((previous) => {
      const next = new Set(previous);
      let parent = prefix;
      for (const folder of folders) {
        next.add(parent + folder);
        parent += folder + slash;
      }
      return next;
    });
  }, [path, selectedFile]);
  const matches = useQuery({
    queryKey: ["file-search", projectId, threadId, readyQuery, showHidden],
    queryFn: () => rpc.request("files.search", { ...scope, query: readyQuery, includeHidden: showHidden }),
    enabled: active && !!path && searching && !!readyQuery,
  });

  useEffect(() => {
    if (!search) {
      setReadyQuery("");
      return;
    }
    const timeout = setTimeout(() => setReadyQuery(search), 180);
    return () => clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    if (active && searchOpen) input.current?.focus();
  }, [active, searchOpen]);

  useEffect(() => {
    if (results.current) results.current.scrollTop = 0;
  }, [readyQuery]);

  useEffect(() => {
    if (!active || !threadId) return;
    return rpc.on("chat.finished", (event) => {
      if (event.threadId !== threadId) return;
      void cache.invalidateQueries({ queryKey: ["project-files", projectId, threadId] });
      void cache.invalidateQueries({ queryKey: ["file-search", projectId, threadId] });
    });
  }, [active, cache, projectId, rpc, threadId]);

  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([
        root.refetch(),
        cache.invalidateQueries({ queryKey: ["project-files", projectId, threadId] }),
        ...(searching && readyQuery ? [matches.refetch()] : []),
      ]);
    } finally {
      setRefreshing(false);
    }
  }

  function toggle(folder: string) {
    setCurrent(folder);
    setExpanded((previous) => {
      const next = new Set(previous);
      if (next.has(folder)) next.delete(folder);
      else next.add(folder);
      return next;
    });
  }

  function openFile(file: string) {
    setCurrent(file);
    useRightPanelStore.getState().openFile({ ...scope, path: file });
  }

  const pending = readyQuery !== search || matches.isPending;
  return (
    <div className={css.page} data-files-page>
      <FilesToolbar
        path={path}
        scope={scope}
        active={active}
        busy={refreshing}
        searchOpen={searchOpen}
        showHidden={showHidden}
        onRefresh={() => void refresh()}
        onSearchToggle={() => setSearchOpen(!searchOpen)}
        onHiddenToggle={() => setShowHidden(!showHidden)}
      />
      {searchOpen && (
        <SearchInput
          ref={input}
          label={t`Search workspace files`}
          placeholder={t`Search workspace files`}
          className="mx-2 mt-2 shrink-0"
          maxLength={256}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.stopPropagation();
              if (query) setQuery("");
              else setSearchOpen(false);
            }
          }}
        />
      )}
      {root.error ? (
        <p role="alert" className="px-4 py-3 text-sm text-(--color-text-danger)">
          {errorMessage(root.error)}
        </p>
      ) : !path ? (
        <p role="status" className="px-4 py-3 text-sm text-tertiary">{t`Loading…`}</p>
      ) : (
        <>
          <div hidden={searching} className={css.body}>
            <FileTree
              scope={scope}
              path=""
              active={active && !searching}
              expanded={expanded}
              current={selectedFile ?? current}
              showHidden={showHidden}
              onToggle={toggle}
              onOpen={openFile}
            />
          </div>
          {searching && (
            <div ref={results} className={css.body} aria-busy={pending || matches.isFetching}>
              {pending ? (
                <p role="status" className="px-2 py-2 text-sm text-tertiary">{t`Loading…`}</p>
              ) : matches.error ? (
                <p role="alert" className="px-2 py-2 text-sm text-(--color-text-danger)">
                  {errorMessage(matches.error)}
                </p>
              ) : matches.data?.entries.length ? (
                <SearchResultTree
                  key={readyQuery}
                  root={path}
                  entries={matches.data.entries}
                  query={readyQuery}
                  current={selectedFile ?? current}
                  onOpen={openFile}
                />
              ) : (
                <p
                  role="status"
                  className="px-2 py-2 text-sm text-tertiary"
                >{t`No matching workspace files`}</p>
              )}
              {!pending && matches.data?.limited && (
                <p
                  role="status"
                  className="px-2 py-2 text-xs text-tertiary"
                >{t`Some results are omitted. Try a more specific search.`}</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
