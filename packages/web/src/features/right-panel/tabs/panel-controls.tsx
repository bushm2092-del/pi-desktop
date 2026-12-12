import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { PanelToggleIcon } from "@/components/icons";
import { MaximizeIcon } from "../icons";
import { isSessionPanelTab, useCurrentRightPanel, useRightPanelStore } from "../store";

export const rightPanelId = "app-shell-right-panel";

/** 右上角控件：进入完整视图和隐藏/显示分栏。标题栏和分栏标签行共用同一份。 */
export function PanelControls({ showMaximize }: { showMaximize: boolean }) {
  const open = useCurrentRightPanel((panel) => panel.open);
  const maximized = useCurrentRightPanel((panel) => panel.maximized);
  const tabCount = useCurrentRightPanel((panel) => panel.tabs.filter(isSessionPanelTab).length);
  const toggle = useRightPanelStore((state) => state.toggle);
  const toggleMaximized = useRightPanelStore((state) => state.toggleMaximized);

  return (
    <PanelControlButtons
      panelId={rightPanelId}
      open={open}
      maximized={maximized}
      tabCount={tabCount}
      onToggle={toggle}
      onMaximize={toggleMaximized}
      showMaximize={showMaximize}
    />
  );
}

export function PanelControlButtons({
  panelId,
  open,
  maximized = false,
  tabCount = 0,
  showMaximize,
  onToggle,
  onMaximize,
}: {
  panelId?: string;
  open: boolean;
  maximized?: boolean;
  tabCount?: number;
  showMaximize: boolean;
  onToggle?: () => void;
  onMaximize?: () => void;
}) {
  const { t } = useLingui();
  return (
    <div className="no-drag flex shrink-0 items-center gap-toolbar-action">
      {showMaximize ? (
        <IconButton
          radius="full"
          iconSize="sm"
          className="aria-pressed:bg-secondary-ghost-hover"
          aria-label={maximized ? t`Restore panel` : t`Maximize panel`}
          data-app-shell-workspace-layout-toggle="right-panel"
          aria-pressed={maximized}
          onClick={onMaximize}
        >
          <MaximizeIcon />
        </IconButton>
      ) : null}
      <IconButton
        radius="full"
        iconSize="sm"
        className="aria-pressed:bg-secondary-ghost-hover"
        aria-controls={panelId}
        aria-label={open ? t`Hide tabs` : t`Show tabs`}
        aria-description={
          tabCount ? t`${plural(tabCount, { one: "# open tab", other: "# open tabs" })}` : undefined
        }
        aria-pressed={open}
        onClick={onToggle}
      >
        <PanelToggleIcon open={open} className="shrink-0 rotate-180" />
      </IconButton>
    </div>
  );
}
