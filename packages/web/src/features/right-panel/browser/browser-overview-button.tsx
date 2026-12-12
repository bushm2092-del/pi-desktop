import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { useWorkspaceStore } from "../../workspace/store";
import { BrowserIcon } from "../icons";
import { useRightPanelStore } from "../store";

export function BrowserOverviewButton() {
  const { t } = useLingui();
  const browserVisible = useWorkspaceStore((state) => state.browserWorkspace !== null);
  const openOverview = useRightPanelStore((state) => state.openBrowserOverview);
  return (
    <IconButton
      aria-label={t`Browser`}
      title={t`Space overview`}
      aria-current={browserVisible ? "page" : undefined}
      size="md"
      iconSize="sm"
      radius="full"
      selected={browserVisible}
      onClick={openOverview}
    >
      <BrowserIcon />
    </IconButton>
  );
}
