import { useLingui } from "@lingui/react/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { errorMessage } from "@/i18n/error-message";
import type { MethodResult } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { menuItemClass } from "@pi-desktop/ui/components/menu";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { cn } from "@pi-desktop/ui/lib/utils";
import { threadModelKey } from "../../composer/models";
import { useRpc } from "../../rpc/rpc-provider";
import { threadsKey } from "../../threads/queries";
import { useWorkspaceStore } from "../../workspace/store";
import { refreshUsage } from "../conversation-usage";
import { messagesKey } from "../messages";

function treeOrder(rows: MethodResult<"threads.tree">) {
  const children = new Map<string | null, typeof rows>();
  for (const row of rows) {
    const siblings = children.get(row.parentId) ?? [];
    siblings.push(row);
    children.set(row.parentId, siblings);
  }
  const pending = (children.get(null) ?? []).toReversed().map((row) => ({ ...row, depth: 0 }));
  const ordered: typeof pending = [];
  while (pending.length) {
    const node = pending.pop()!;
    ordered.push(node);
    const next = children.get(node.entryId) ?? [];
    const depth = node.depth + Number(next.length > 1);
    pending.push(...next.toReversed().map((row) => ({ ...row, depth })));
  }
  return ordered;
}

export function BranchOptions({
  threadId,
  fork,
  initialEntryId,
  onClose,
  onDraft,
}: {
  threadId: string;
  fork: boolean;
  initialEntryId?: string;
  onClose(): void;
  onDraft(draft: string): void;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const [search, setSearch] = useState("");
  const revealEntry = useCallback((element: HTMLButtonElement | null) => {
    element?.scrollIntoView({ block: "nearest" });
  }, []);
  const tree = useQuery({
    queryKey: ["thread-tree", threadId],
    queryFn: () => rpc.request("threads.tree", { threadId }),
    staleTime: 0,
  });
  const items = treeOrder(tree.data ?? []).filter(
    (entry) =>
      (!fork || (entry.active && entry.role === "user")) &&
      entry.text.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  );
  const select = useMutation({
    mutationFn: async (entryId: string) => {
      if (fork) {
        const thread = await rpc.request("threads.fork", { threadId, entryId });
        await cache.invalidateQueries({ queryKey: threadsKey });
        useWorkspaceStore.getState().openThread(thread.id);
      } else {
        const result = await rpc.request("threads.navigate", { threadId, entryId });
        if (result.draft !== undefined) onDraft(result.draft);
        await Promise.all([
          cache.invalidateQueries({ queryKey: messagesKey(threadId) }),
          refreshUsage(cache, threadId),
          cache.invalidateQueries({ queryKey: threadModelKey(threadId) }),
        ]);
      }
    },
    onSuccess: onClose,
  });
  return (
    <>
      <SearchInput
        label={t`Search messages`}
        placeholder={t`Search messages`}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      <div className="min-h-0 overflow-y-auto">
        {items.map((item) => (
          <button
            key={item.entryId}
            ref={item.entryId === initialEntryId ? revealEntry : undefined}
            aria-current={item.entryId === initialEntryId ? true : undefined}
            type="button"
            disabled={select.isPending}
            className={cn(
              menuItemClass,
              "w-full justify-start gap-2 text-start hover:bg-secondary-ghost-hover disabled:opacity-50",
              item.entryId === initialEntryId && "bg-secondary-ghost-hover",
            )}
            style={fork ? undefined : { paddingInlineStart: `${8 + Math.min(item.depth, 5) * 12}px` }}
            onClick={() => select.mutate(item.entryId)}
          >
            <span className="shrink-0 text-xs text-tertiary">
              {item.role === "user" ? t`User` : t`Assistant`}
            </span>
            <span className="min-w-0 flex-1 truncate">{item.text || t`Image`}</span>
            {!fork && item.active && (
              <span className="shrink-0 text-xs text-tertiary">{t`Current branch`}</span>
            )}
          </button>
        ))}
        {!items.length && (
          <p role="status" className="p-2 text-sm text-tertiary">
            {tree.error ? errorMessage(tree.error) : tree.isPending ? t`Loading…` : t`No matching messages`}
          </p>
        )}
      </div>
      {select.error && (
        <Alert variant="danger">
          {errorMessage(select.error)}
        </Alert>
      )}
    </>
  );
}
