import { useLingui } from "@lingui/react/macro";
import type { Thread } from "@pi-desktop/protocol";
import { MenuItem } from "@pi-desktop/ui/components/menu";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@pi-desktop/ui/components/context-menu";
import type { ReactElement } from "react";
import { BoardIcon } from "./board-button";
import { useBoardPlacement } from "./use-board-placement";

function useMembership(thread: Thread) {
  const { t } = useLingui();
  const { mutate, isPending } = useBoardPlacement();
  return {
    label: thread.board ? t`Remove from tasks` : t`Add to tasks`,
    disabled: isPending,
    onSelect: () => mutate({ id: thread.id, target: thread.board ? null : { column: "todo" } }),
  };
}
export function BoardMenuItem({ thread }: { thread: Thread }) {
  const { label, ...action } = useMembership(thread);
  return (
    <MenuItem icon={<BoardIcon />} {...action}>
      {label}
    </MenuItem>
  );
}
export function BoardContextMenu({ thread, children }: { thread: Thread; children: ReactElement }) {
  const { label, ...action } = useMembership(thread);
  return (
    <ContextMenu modal={false}>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem icon={<BoardIcon />} {...action}>
          {label}
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}
