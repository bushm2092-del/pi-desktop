import { useLingui } from "@lingui/react/macro";
import { useId } from "react";
import { cn } from "@pi-desktop/ui/lib/utils";
import { Spinner } from "@pi-desktop/ui/components/spinner";
import type { ListedThread } from "../../threads/queries";
import { ThreadActionsMenu } from "../../threads/thread-actions-menu";
import { ThreadTaskIcon, ThreadTitleLabel } from "../../threads/thread-title-label";
import { useThreadStatusActions } from "../../threads/use-thread-status-actions";
import { useWorkspaceStore } from "../../workspace/store";

export function ActivityThreadRow({ thread, projectName }: { thread: ListedThread; projectName?: string }) {
  const { t } = useLingui();
  const titleId = useId();
  const active = useWorkspaceStore((state) => state.activeThreadId === thread.id);
  const openThread = useWorkspaceStore((state) => state.openThread);
  const statusActions = useThreadStatusActions(thread);
  const status = thread.running ? t`Generating` : thread.unreadVersion ? t`Unread` : undefined;

  return (
    <div
      role="listitem"
      className={cn(
        "group sidebar-item flex min-h-(--height-token-row) items-start gap-0.5 rounded-(--radius-token-row) pe-1",
        active
          ? "bg-(--color-background-secondary-ghost-active)"
          : "hover:bg-secondary-ghost-hover focus-within:bg-secondary-ghost-hover",
      )}
    >
      <button
        type="button"
        data-activity-thread-id={thread.id}
        aria-current={active ? "page" : undefined}
        aria-labelledby={titleId}
        aria-description={status}
        onClick={(event) => {
          const button = event.currentTarget;
          const fromKeyboard = event.detail === 0;
          openThread(thread.id);
          if (!fromKeyboard) return;
          requestAnimationFrame(() => {
            if (!button.isConnected && document.activeElement === document.body) {
              document
                .querySelector<HTMLButtonElement>(`[data-activity-thread-id="${CSS.escape(thread.id)}"]`)
                ?.focus();
            }
          });
        }}
        className="flex min-h-(--height-token-row) min-w-0 flex-1 cursor-interaction flex-col justify-center rounded-lg ps-[var(--padding-row-cell-x,var(--padding-row-x))] py-1.5 text-start focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
      >
        <span id={titleId} className="flex min-w-0 items-center gap-1.5 text-sm">
          {thread.board && <ThreadTaskIcon />}
          {thread.running ? (
            <Spinner size="sm" />
          ) : thread.unreadVersion ? (
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-(--color-text-info)" />
          ) : null}
          <span
            className={cn(
              "min-w-0 truncate text-default",
              active && "font-medium",
              thread.unreadVersion && "font-semibold",
            )}
            dir="auto"
            title={thread.title}
          >
            <ThreadTitleLabel title={thread.title} />
          </span>
          {projectName ? (
            <span
              className="max-w-[42%] shrink-0 truncate text-xs text-tertiary"
              dir="auto"
              title={projectName}
            >
              {projectName}
            </span>
          ) : null}
        </span>
        {thread.preview ? (
          <span dir="auto" className="mt-0.5 line-clamp-2 text-xs leading-snug text-tertiary">
            {thread.preview}
          </span>
        ) : null}
      </button>
      <div className="mt-1 shrink-0">
        <ThreadActionsMenu thread={thread} statusActions={statusActions} />
      </div>
    </div>
  );
}
