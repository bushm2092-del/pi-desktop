import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { ChevronRightIcon } from "@pi-desktop/ui/components/icons";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useState } from "react";
import { useCurrentRightPanel, useRightPanelStore } from "../right-panel/store";
import type { ListedThread } from "../threads/queries";
import { useWorkspaceStore } from "../workspace/store";
import { ThreadItem } from "./thread-item";

export type ChildThreads = ReadonlyMap<string, readonly ListedThread[]>;

export function ThreadRows({
  threads,
  childrenByParent,
  nested,
  hideLastDivider,
}: {
  threads: readonly ListedThread[];
  childrenByParent: ChildThreads;
  nested?: boolean;
  hideLastDivider?: boolean;
}) {
  return threads.map((thread, index) => (
    <ThreadTreeRow key={thread.id} thread={thread} childrenByParent={childrenByParent} nested={nested}
      hideDivider={hideLastDivider && index === threads.length - 1} />
  ));
}

function ThreadTreeRow({
  thread,
  childrenByParent,
  nested,
  panelOwner,
  hideDivider,
}: {
  thread: ListedThread;
  childrenByParent: ChildThreads;
  nested?: boolean;
  panelOwner?: string;
  hideDivider?: boolean;
}) {
  const { t } = useLingui();
  const [expanded, setExpanded] = useState(true);
  const children = childrenByParent.get(thread.id);
  const activeSide = useCurrentRightPanel(({ open, tabs, activeTabId }) =>
    open && tabs.some((tab) => tab.kind === "side-chat" && tab.id === activeTabId && tab.threadId === thread.id)
  );
  const row = (
    <ThreadItem
      thread={thread}
      nested={nested}
      className={hideDivider ? "after:!hidden" : undefined}
      selected={activeSide || undefined}
      onOpen={panelOwner ? () => {
        useWorkspaceStore.getState().openThread(panelOwner);
        useRightPanelStore.getState().openSideChat(panelOwner, thread.id);
      } : undefined}
      trailing={children?.length ? (
        <IconButton
          size="2xs"
          className="ms-1 shrink-0"
          aria-label={expanded ? t`Collapse side chats` : t`Expand side chats`}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronRightIcon className={expanded ? "rotate-90" : undefined} />
        </IconButton>
      ) : undefined}
    />
  );
  if (!children?.length) return row;
  return (
    <div role="presentation">
      {row}
      {expanded && (
        <div role="list" className={cn("border-s border-default ps-2", nested ? "ms-10" : "ms-4")}>
          {children.map((child) => (
            <ThreadTreeRow key={child.id} thread={child} childrenByParent={childrenByParent} panelOwner={panelOwner ?? thread.id} />
          ))}
        </div>
      )}
    </div>
  );
}
