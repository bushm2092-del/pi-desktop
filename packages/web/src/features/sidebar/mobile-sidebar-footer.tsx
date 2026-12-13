import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { BoardButton } from "../session-board/board-button";
import { NewChatIcon } from "@/components/icons";
import { SettingsButton } from "../settings/settings-button";
import { useWorkspaceStore } from "../workspace/store";

export function MobileSidebarFooter() {
  const { t } = useLingui();
  const startNewChat = useWorkspaceStore((state) => state.startNewChat);

  return (
    <div
      data-mobile-sidebar-footer=""
      className="flex shrink-0 items-center justify-between gap-2 border-t border-default p-3"
    >
      <Button variant="soft" size="lg" onClick={() => startNewChat()}>
        <NewChatIcon className="size-5 shrink-0" aria-hidden="true" />
        {t`New chat`}
      </Button>
      <BoardButton />
      <SettingsButton />
    </div>
  );
}
