import { useLingui } from "@lingui/react/macro";
import type { BoardColumn } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { useDragReorder } from "@pi-desktop/ui/lib/use-drag-reorder";
import { cn } from "@pi-desktop/ui/lib/utils";
import { Plus } from "lucide-react";
import type { ListedThread } from "../threads/queries";
import { useBoardScroll } from "./board-view";
import { useColumns } from "./columns";
import { TaskCard } from "./task-card";
import { useBoardPlacement } from "./use-board-placement";

export function BoardLane({
  column,
  threads,
  names,
  create,
}: {
  column: BoardColumn;
  threads: ListedThread[];
  names: Map<string, string>;
  create: () => void;
}) {
  const { t } = useLingui();
  const { Icon, tint, label } = useColumns()[column];
  const move = useBoardPlacement();
  const scroll = useBoardScroll(column);
  const drop = useDragReorder({
    id: "lane-" + column,
    type: "board",
    onReorder: (id) => move.mutate({ id, target: { column } }),
  });
  return (
    <section
      {...drop}
      draggable={false}
      data-board-column={column}
      aria-label={label}
      className={cn(
        drop.className,
        "flex min-w-44 @max-sm:min-w-[80%] flex-1 flex-col gap-2 rounded-2xl p-2 data-[drop-position]:ring-1 data-[drop-position]:ring-inset",
      )}
      style={{ backgroundColor: `color-mix(in srgb, ${tint} 7%, transparent)` }}
    >
      <h2 className="flex items-center gap-2 px-2 py-1.5 text-sm font-medium">
        <Icon size={16} strokeWidth={1.75} color={tint} aria-hidden="true" />
        {label}
        <span className="ms-auto rounded-md bg-surface px-1.5 text-xs text-secondary tabular-nums">
          {threads.length}
        </span>
      </h2>
      <div ref={scroll} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-y-contain">
        {threads.map((thread) => (
          <TaskCard
            key={thread.id}
            thread={thread}
            project={thread.projectId ? names.get(thread.projectId) : undefined}
            column={column}
          />
        ))}
        <Button
          data-add-task=""
          size="md"
          variant="ghost"
          className="w-full shrink-0 text-secondary"
          aria-label={t`Add task to ${label}`}
          onClick={create}
        >
          <Plus size={16} strokeWidth={1.5} />
          {t`Add task`}
        </Button>
      </div>
    </section>
  );
}
