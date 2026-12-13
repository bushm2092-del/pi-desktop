import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { BoardButton } from "../session-board/board-button";
import { NewChatIcon } from "@/components/icons";
import { BrowserIcon } from "../right-panel/icons";
import { useRightPanelStore } from "../right-panel/store";
import { useWorkspaceStore } from "../workspace/store";

export function SidebarActions() {
  const { t } = useLingui();
  const browserWorkspaceOpen = useWorkspaceStore((state) => state.browserWorkspace !== null);
  const startNewChat = useWorkspaceStore((state) => state.startNewChat);
  const openBrowserOverview = useRightPanelStore((state) => state.openBrowserOverview);

  return (
    <div className="flex flex-col gap-nav-row-gap">
      <Button
        size="md"
        iconSize="sm"
        className="gap-2 px-row-x text-base text-default [&>span]:justify-start"
        onClick={() => startNewChat()}
      >
        <NewChatIcon className="shrink-0" aria-hidden="true" />
        {t`New chat`}
      </Button>
      <BoardButton />
      <Button
        size="md"
        iconSize="sm"
        className="gap-2 px-row-x text-base text-default [&>span]:justify-start"
        data-sidebar-destination="builtin:browser"
        aria-current={browserWorkspaceOpen ? "page" : undefined}
        selected={browserWorkspaceOpen}
        onClick={openBrowserOverview}
      >
        <BrowserIcon aria-hidden="true" />
        {t`Browser`}
      </Button>
    </div>
  );
}
