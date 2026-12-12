import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { X as CloseIcon } from "lucide-react";
import { BackIcon } from "@/components/icons";
import { useThreads } from "../../../threads/queries";
import { ThreadTitleLabel } from "../../../threads/thread-title-label";
import { useRightPanelStore } from "../../store";

export function BrowserOverviewBackButton() {
  const { t } = useLingui();
  const openBrowserOverview = useRightPanelStore((state) => state.openBrowserOverview);
  return (
    <IconButton
      className="no-drag shrink-0"
      size="md"
      radius="full"
      iconSize="sm"
      aria-label={t`Back to browser overview`}
      onClick={openBrowserOverview}
    >
      <BackIcon aria-hidden="true" />
    </IconButton>
  );
}

export function BrowserWorkspaceControls({ owner }: { owner: string | null }) {
  const { t } = useLingui();
  const { data: threads } = useThreads();
  const source = owner === null ? undefined : threads?.find((thread) => thread.id === owner);
  const closeBrowserOverview = useRightPanelStore((state) => state.closeBrowserOverview);

  return (
    <div className="no-drag flex min-w-0 items-center gap-toolbar-action">
      {owner !== null && (
        <span
          data-browser-session-source={owner}
          className="max-w-32 truncate rounded-full bg-surface-secondary px-2 text-xs text-secondary"
          title={source?.title}
        >
          {source ? <ThreadTitleLabel title={source.title} /> : t`Unknown chat`}
        </span>
      )}
      <IconButton
        size="md"
        radius="full"
        iconSize="sm"
        aria-label={t`Close browser workspace`}
        onClick={closeBrowserOverview}
      >
        <CloseIcon aria-hidden="true" />
      </IconButton>
    </div>
  );
}
