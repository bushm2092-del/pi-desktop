import { useLingui } from "@lingui/react/macro";
import { useMutation } from "@tanstack/react-query";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from "@pi-desktop/ui/components/menu";
import { useRef, useState } from "react";
import { SectionOptionsIcon } from "@/components/icons";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import { useWorkspaceStore } from "../../workspace/store";
import { useSidebarActivity } from "./store";

export function ActivityOptions({ hasUnread }: { hasUnread: boolean }) {
  const { t } = useLingui();
  const rpc = useRpc();
  const showPriority = useSidebarActivity((state) => state.showPriority);
  const showPinned = useSidebarActivity((state) => state.showPinned);
  const setShowPriority = useSidebarActivity((state) => state.setShowPriority);
  const setShowPinned = useSidebarActivity((state) => state.setShowPinned);
  const setWorkspace = useWorkspaceStore((state) => state.set);
  const [open, setOpen] = useState(false);
  const openingSettings = useRef(false);
  const markAllRead = useMutation({
    mutationFn: () => rpc.request("threads.markRead", { scope: "all" }),
    onSuccess: () => setOpen(false),
  });

  return (
    <Menu open={open} onOpenChange={setOpen}>
      <MenuTrigger asChild>
        <IconButton size="xs" variant="transparent" aria-label={t`Activity view options`}>
          <SectionOptionsIcon />
        </IconButton>
      </MenuTrigger>
      <MenuContent
        align="end"
        onCloseAutoFocus={(event) => {
          if (!openingSettings.current) return;
          event.preventDefault();
          openingSettings.current = false;
        }}
      >
        <MenuCheckboxItem
          checked={showPriority}
          onCheckedChange={setShowPriority}
          onSelect={(event) => event.preventDefault()}
        >
          {t`Show priorities`}
        </MenuCheckboxItem>
        <MenuCheckboxItem
          checked={showPinned}
          onCheckedChange={setShowPinned}
          disabled={!showPriority}
          onSelect={(event) => event.preventDefault()}
        >
          {t`Include pinned chats`}
        </MenuCheckboxItem>
        <MenuSeparator />
        <MenuItem
          disabled={!hasUnread || markAllRead.isPending}
          onSelect={(event) => {
            event.preventDefault();
            markAllRead.mutate();
          }}
        >
          {t`Mark all as read`}
        </MenuItem>
        <MenuItem
          onSelect={() => {
            openingSettings.current = true;
            setWorkspace({ settingsOpen: true, settingsSection: "archived" });
          }}
        >
          {t`Archived chats`}
        </MenuItem>
        {markAllRead.error ? <MenuLabel role="alert">{errorMessage(markAllRead.error)}</MenuLabel> : null}
      </MenuContent>
    </Menu>
  );
}
