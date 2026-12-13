import { ArchiveIcon, FolderExpandedIcon, PinIcon } from "@/components/icons";
import { SidebarActionMenuContent } from "@/components/sidebar-action-menu";
import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { BoardMenuItem } from "../session-board/membership";
import { useRef, useState, type ReactNode } from "react";
import { FolderInput } from "lucide-react";
import type { Thread } from "@pi-desktop/protocol";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { MoreIcon, PencilIcon } from "@pi-desktop/ui/components/icons";
import { Menu, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { useRightPanelStore } from "../right-panel/store";
import { useWorkspaceStore } from "../workspace/store";
import type { useThreadStatusActions } from "./use-thread-status-actions";
import { RenameThreadDialog } from "./rename-thread-dialog";
import { MoveThreadDialog } from "./move-thread-dialog";

export function ThreadActionsMenu({
  thread,
  statusActions,
  extra,
}: {
  thread: Thread;
  extra?: ReactNode;
  statusActions?: ReturnType<typeof useThreadStatusActions>;
}) {
  const { t } = useLingui();
  const [open, setOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const handingOffFocus = useRef(false);
  return (
    <>
      <Menu open={open} onOpenChange={setOpen}>
        <MenuTrigger asChild>
          <IconButton
            ref={trigger}
            variant="transparent"
            size="2xs"
            aria-label={t`Chat actions: ${thread.title}`}
            data-thread-actions-trigger="true"
            className={
              statusActions
                ? "shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
                : "shrink-0"
            }
          >
            <MoreIcon />
          </IconButton>
        </MenuTrigger>
        <SidebarActionMenuContent
          onCloseAutoFocus={(event) => {
            if (handingOffFocus.current) {
              event.preventDefault();
              handingOffFocus.current = false;
            }
          }}
        >
          <MenuItem
            icon={<PencilIcon />}
            onSelect={() => {
              handingOffFocus.current = true;
              setRenameOpen(true);
            }}
          >
            {t`Rename`}
          </MenuItem>
          <MenuItem
            icon={<FolderInput size={16} strokeWidth={1.5} aria-hidden="true" />}
            onSelect={() => {
              handingOffFocus.current = true;
              setMoveOpen(true);
            }}
          >{t`Move to project`}</MenuItem>
          <MenuItem
            icon={<FolderExpandedIcon />}
            onSelect={() => {
              useWorkspaceStore.getState().openThread(thread.id);
              useRightPanelStore.getState().openFiles({ projectId: thread.projectId, threadId: thread.id });
            }}
          >
            {t`Open file sidebar`}
          </MenuItem>
          <BoardMenuItem thread={thread} />
          {statusActions ? (
            <ThreadStatusMenuItems
              pinned={thread.pinned}
              actions={statusActions}
              onSuccess={() => setOpen(false)}
            />
          ) : null}
          {extra}
        </SidebarActionMenuContent>
      </Menu>
      {moveOpen ? (
        <MoveThreadDialog
          thread={thread}
          onClose={() => {
            setMoveOpen(false);
            requestAnimationFrame(() => trigger.current?.focus());
          }}
        />
      ) : null}
      <RenameThreadDialog
        thread={thread}
        open={renameOpen}
        onOpenChange={setRenameOpen}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          trigger.current?.focus();
        }}
      />
    </>
  );
}

function ThreadStatusMenuItems({
  pinned,
  actions: { isPending, error, togglePin, archive },
  onSuccess,
}: {
  pinned: boolean;
  actions: ReturnType<typeof useThreadStatusActions>;
  onSuccess: () => void;
}) {
  const { t } = useLingui();

  return (
    <>
      <MenuSeparator />
      <MenuItem
        icon={<PinIcon />}
        disabled={isPending}
        onSelect={(event) => {
          event.preventDefault();
          togglePin(onSuccess);
        }}
      >
        {pinned ? t`Unpin` : t`Pin`}
      </MenuItem>
      <MenuItem
        icon={<ArchiveIcon />}
        disabled={isPending}
        onSelect={(event) => {
          event.preventDefault();
          archive(onSuccess);
        }}
      >
        {t`Archive`}
      </MenuItem>
      {error ? <MenuLabel role="alert">{errorMessage(error)}</MenuLabel> : null}
    </>
  );
}
