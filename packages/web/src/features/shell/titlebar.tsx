import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { cn } from "@pi-desktop/ui/lib/utils";
import { Menu } from "lucide-react";
import type { Ref } from "react";
import { BackIcon, ForwardIcon, PanelToggleIcon } from "@/components/icons";
import { useWorkspaceStore } from "../workspace/store";
import { BrowserOverviewButton } from "../right-panel/browser/browser-overview-button";
import { PanelControls } from "../right-panel/tabs/panel-controls";
import { BOARD } from "../workspace/navigation";
import { Button } from "@pi-desktop/ui/components/button";
import { ConversationDetails } from "../conversation/conversation-details";
import { ThreadTitle } from "./thread-title";

const titlebarDivider =
  "has-[:is([data-app-shell-main-titlebar],[data-browser-overview-header])]:divider-hairline-block-end";

export function Titlebar({
  compact,
  sidebarOpen,
  sidebarTrigger,
  browserWorkspaceOpen,
  rightOpen,
  browserHeaderRef,
}: {
  compact: boolean;
  sidebarOpen: boolean;
  sidebarTrigger: Ref<HTMLButtonElement>;
  browserWorkspaceOpen: boolean;
  rightOpen: boolean;
  browserHeaderRef: Ref<HTMLDivElement>;
}) {
  const { t } = useLingui();
  const threadId = useWorkspaceStore((state) => state.activeThreadId);
  const toggleSidebar = useWorkspaceStore((state) => state.toggleSidebar);
  const boardOpen = useWorkspaceStore((state) => state.boardOpen);
  const fromBoard = useWorkspaceStore((state) => state.backHistory.at(-1) === BOARD);
  const canGoBack = useWorkspaceStore((state) => state.backHistory.length > 0);
  const canGoForward = useWorkspaceStore((state) => state.forwardHistory.length > 0);
  const goBack = useWorkspaceStore((state) => state.goBack);
  const goForward = useWorkspaceStore((state) => state.goForward);

  return (
    <header
      className={cn(
        "draggable absolute start-0 end-(--app-shell-titlebar-end-inset,0px) top-0 z-30 flex h-(--app-shell-titlebar-height) min-w-0 items-center",
        !sidebarOpen && titlebarDivider,
      )}
      data-app-shell-titlebar="true"
    >
      <div
        className="no-drag flex min-w-max shrink-0 items-center gap-toolbar-action ps-[max(var(--spacing-token-safe-header-left),0.5rem)] pe-2.5"
        data-app-shell-header-slot="start"
        style={{ width: compact ? undefined : "var(--app-shell-left-panel-width)" }}
      >
        <IconButton
          ref={sidebarTrigger}
          iconSize="sm"
          suppressActiveStyle
          aria-controls="app-shell-sidebar"
          aria-expanded={sidebarOpen}
          aria-label={sidebarOpen ? t`Hide sidebar` : t`Show sidebar`}
          data-app-shell-sidebar-trigger="true"
          onClick={toggleSidebar}
        >
          {compact ? <Menu aria-hidden="true" /> : <PanelToggleIcon open={sidebarOpen} animate={false} />}
        </IconButton>
        {!compact && (sidebarOpen || !browserWorkspaceOpen) && (
          <div
            className="ms-auto flex items-center gap-toolbar-action"
            role="group"
            aria-label={t`Chat navigation`}
          >
            <IconButton iconSize="sm" disabled={!canGoBack} aria-label={t`Back`} onClick={goBack}>
              <BackIcon />
            </IconButton>
            <IconButton iconSize="sm" disabled={!canGoForward} aria-label={t`Forward`} onClick={goForward}>
              <ForwardIcon />
            </IconButton>
          </div>
        )}
      </div>
      <div
        ref={browserWorkspaceOpen && !compact ? browserHeaderRef : undefined}
        data-app-shell-header-slot="center"
        data-browser-workspace-header={browserWorkspaceOpen && !compact ? "" : undefined}
        className={cn(
          "relative flex min-w-0 flex-1 items-center self-stretch",
          sidebarOpen && titlebarDivider,
        )}
      >
        {!browserWorkspaceOpen && fromBoard && threadId && (
          <Button size="sm" className="no-drag ms-2 shrink-0" onClick={goBack}>
            <BackIcon />
            {t`Tasks`}
          </Button>
        )}
        {!browserWorkspaceOpen &&
          (boardOpen ? (
            <span className="ps-4 text-sm font-medium">{t`Tasks`}</span>
          ) : (
            <ThreadTitle compact={compact} />
          ))}
        {(!rightOpen || (!compact && !browserWorkspaceOpen && threadId)) && (
          <div
            className="no-drag ms-auto flex shrink-0 items-center gap-toolbar-action pe-2"
            data-app-shell-header-slot="end"
          >
            {!browserWorkspaceOpen && threadId && <ConversationDetails key={threadId} threadId={threadId} />}
            {compact && <BrowserOverviewButton />}
            {!boardOpen && !rightOpen && <PanelControls showMaximize={false} />}
          </div>
        )}
      </div>
    </header>
  );
}
