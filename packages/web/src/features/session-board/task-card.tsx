import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { type BoardColumn } from "@pi-desktop/protocol";
import { Spinner } from "@pi-desktop/ui/components/spinner";
import {
  MenuItem,
  MenuSeparator,
  MenuSub,
  MenuSubTrigger,
  MenuSubContent,
} from "@pi-desktop/ui/components/menu";
import { useDragReorder } from "@pi-desktop/ui/lib/use-drag-reorder";
import { cn } from "@pi-desktop/ui/lib/utils";
import { FolderIcon } from "@/components/icons";
import { formatMessageTime } from "../conversation/format-time";
import { DeleteChatDialog } from "../settings/archived/delete-chat-dialog";
import type { ListedThread } from "../threads/queries";
import { ThreadTitleLabel } from "../threads/thread-title-label";
import { ThreadActionsMenu } from "../threads/thread-actions-menu";
import { useThreadStatusActions } from "../threads/use-thread-status-actions";
import { useWorkspaceStore } from "../workspace/store";
import { ReviewDialog, useReviewLabel } from "./review-dialog";
import { columns, useColumns } from "./columns";
import { useBoardPlacement } from "./use-board-placement";

export function TaskCard({
  thread,
  project,
  column,
}: {
  thread: ListedThread;
  project?: string;
  column: BoardColumn;
}) {
  const { t, i18n } = useLingui();
  const labels = useColumns();
  const open = useWorkspaceStore((s) => s.openThread);
  const status = useThreadStatusActions(thread);
  const [deleting, setDeleting] = useState(false);
  const [reviewing, showReview] = useState(false);
  const reviewLabel = useReviewLabel(thread.review);
  const move = useBoardPlacement();
  const drag = useDragReorder({
    id: thread.id,
    type: "board",
    onReorder: (id, anchor, position) =>
      move.mutate({ id, target: { column, anchor: { id: anchor, position } } }),
  });
  return (
    <article
      {...drag}
      data-task-id={thread.id}
      className={cn(
        drag.className,
        "group relative shrink-0 rounded-xl border border-subtle bg-surface transition-shadow hover:shadow-sm",
      )}
    >
      <button
        type="button"
        className="flex w-full cursor-interaction flex-col gap-2 rounded-xl p-3 text-start focus-visible:outline-ring"
        onClick={() => open(thread.id)}
      >
        <span className="line-clamp-2 w-full pe-6 text-sm font-medium break-words text-emphasis" dir="auto">
          <ThreadTitleLabel title={thread.title} />
        </span>
        {thread.preview && thread.preview !== thread.title && (
          <span className="line-clamp-3 w-full text-xs leading-relaxed break-words text-secondary" dir="auto">
            {thread.preview}
          </span>
        )}
        {project && (
          <span className="flex max-w-full items-center gap-1 text-xs text-secondary">
            <FolderIcon />
            <span className="truncate">{project}</span>
          </span>
        )}
        <span className="flex w-full flex-wrap items-center justify-between gap-1 text-xs text-tertiary">
          <time dateTime={new Date(thread.updatedAt).toISOString()}>
            {formatMessageTime(thread.updatedAt, i18n)}
          </time>
          {thread.running ? (
            <span className="flex items-center gap-1 text-(--color-text-info)">
              <Spinner size="sm" />
              {t`Generating`}
            </span>
          ) : thread.unreadVersion ? (
            <span className="text-(--color-text-info)">{t`Unread`}</span>
          ) : null}
        </span>
      </button>
      {thread.review && thread.review.mode !== "manual" && (
        <button
          type="button"
          className="flex w-full cursor-interaction items-center gap-1 rounded-b-xl border-t border-subtle px-3 py-2 text-start text-xs text-secondary hover:bg-surface-hover"
          onClick={() => showReview(true)}
        >
          {thread.review.phase === "reviewing" && <Spinner size="sm" />}
          {reviewLabel}
        </button>
      )}
      <div className="absolute end-2 top-2">
        <ThreadActionsMenu
          thread={thread}
          statusActions={status}
          extra={
            <>
              <MenuItem onSelect={() => showReview(true)}>{t`Task review`}</MenuItem>
              <MenuSub>
                <MenuSubTrigger>{t`Task status`}</MenuSubTrigger>
                <MenuSubContent>
                  {columns.map((value) => (
                    <MenuItem
                      key={value}
                      disabled={value === column}
                      onSelect={() => move.mutate({ id: thread.id, target: { column: value } })}
                    >
                      {labels[value].label}
                    </MenuItem>
                  ))}
                </MenuSubContent>
              </MenuSub>
              <MenuSeparator />
              <MenuItem
                disabled={!!thread.running}
                onSelect={() => setDeleting(true)}
              >{t`Delete chat`}</MenuItem>
            </>
          }
        />
      </div>
      {reviewing && <ReviewDialog thread={thread} onClose={() => showReview(false)} />}
      {deleting && <DeleteChatDialog thread={thread} onClose={() => setDeleting(false)} />}
    </article>
  );
}
