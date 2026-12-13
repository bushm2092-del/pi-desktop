import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { MarqueeText } from "@pi-desktop/ui/components/marquee-text";
import { useDragReorder } from "@pi-desktop/ui/lib/use-drag-reorder";
import { cn } from "@pi-desktop/ui/lib/utils";
import { Spinner } from "@pi-desktop/ui/components/spinner";
import type { ReactNode } from "react";
import type { ListedThread } from "../threads/queries";
import { BoardContextMenu } from "../session-board/membership";
import { ThreadActionsMenu } from "../threads/thread-actions-menu";
import { useThreadOrder } from "../threads/thread-order";
import { ThreadTaskIcon, ThreadTitleLabel } from "../threads/thread-title-label";
import { useThreadStatusActions } from "../threads/use-thread-status-actions";
import { useWorkspaceStore } from "../workspace/store";
import styles from "./thread-item.module.css";
import { ThreadQuickActions } from "./thread-quick-actions";

export function ThreadItem({
  thread,
  nested,
  className,
  trailing,
  onOpen,
  selected,
}: {
  thread: ListedThread;
  nested?: boolean;
  className?: string;
  trailing?: ReactNode;
  onOpen?: () => void;
  selected?: boolean;
}) {
  const { t } = useLingui();
  const isActiveThread = useWorkspaceStore((state) => state.activeThreadId === thread.id);
  const active = selected ?? isActiveThread;
  const openThread = useWorkspaceStore((state) => state.openThread);
  const reorder = useThreadOrder();
  const actions = useThreadStatusActions(thread);
  const error = reorder.error ?? actions.error;
  const drag = useDragReorder({
    type: "thread",
    id: thread.id,
    onReorder: (sourceId, destinationId, position) =>
      reorder.mutate({ sourceId, destinationId, position, nested: Boolean(nested) }),
  });
  const status = thread.running ? t`Generating` : thread.unreadVersion ? t`Unread` : undefined;

  return (
    <BoardContextMenu thread={thread}>
      <div
        {...drag}
        className={cn(
          drag.className,
          "after:block after:h-px after:content-[''] last:after:hidden",
          className,
        )}
        role="listitem"
      >
        <div
          className={cn("group sidebar-item flex h-(--height-token-row) items-center pe-1.5", styles.row)}
          data-selected={active ? "true" : undefined}
        >
          <button
            type="button"
            aria-current={active ? "page" : undefined}
            aria-description={status}
            data-app-action-sidebar-thread-selected={active ? "true" : undefined}
            onClick={onOpen ?? (() => openThread(thread.id))}
            data-interactive-row-button="true"
            className={cn(
              "flex h-full min-w-0 flex-1 cursor-interaction items-center rounded-lg ps-[var(--padding-row-cell-x,var(--padding-row-x))] text-start text-sm text-default focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring",
              nested && "ps-[calc(var(--padding-row-cell-x,var(--padding-row-x))+1.5rem)]",
            )}
          >
            {thread.board && <ThreadTaskIcon />}
            <MarqueeText
              scrollOnHover={false}
              data-thread-title="true"
              className={cn(
                "min-w-0 flex-1 text-[14px]",
                thread.board && "ms-1.5",
                active && "font-medium",
                thread.unreadVersion && "font-semibold",
              )}
              dir="auto"
              title={thread.title}
            >
              <ThreadTitleLabel title={thread.title} />
            </MarqueeText>
            {status ? (
              <span
                aria-hidden="true"
                className={cn("ms-2 flex size-5 shrink-0 items-center justify-center", styles.status)}
              >
                {thread.running ? (
                  <Spinner size="sm" />
                ) : (
                  <span className="size-1.5 rounded-full bg-(--color-text-info)" />
                )}
              </span>
            ) : null}
          </button>
          <div className={cn("flex shrink-0 items-center gap-1", styles.actions)}>
            <ThreadQuickActions
              pinned={thread.pinned}
              disabled={actions.isPending}
              onTogglePin={() => actions.togglePin()}
              onArchive={() => actions.archive()}
            />
            <ThreadActionsMenu thread={thread} />
          </div>
          {trailing}
        </div>
        {error ? (
          <p role="alert" className="px-2 text-xs text-(--color-text-danger)">
            {errorMessage(error)}
          </p>
        ) : null}
      </div>
    </BoardContextMenu>
  );
}
