import { useLingui } from "@lingui/react/macro";
import { NewChatIcon } from "@/components/icons";
import { FileDiff } from "lucide-react";
import { useId, type ReactNode } from "react";
import { BrowserIcon, FilesIcon, TerminalIcon } from "../icons";
import type { PanelTabKind } from "../store";
import { LauncherOptions, useLauncherOptions, type LauncherAction } from "./launcher-options";
import { LauncherCard } from "./launcher-card";
import { LauncherSearch } from "./launcher-search";
import "./launcher.css";

interface LauncherProps {
  search?: ReactNode;
  filesAvailable: boolean;
  onChat?: () => void;
  chatPending?: boolean;
  onLaunch?: (kind: PanelTabKind) => void;
  onBrowseFiles?: () => void;
  onReviewChanges?: () => void;
}

export function Launcher({
  search,
  filesAvailable,
  onChat,
  chatPending,
  onLaunch,
  onBrowseFiles,
  onReviewChanges,
}: LauncherProps) {
  const { t } = useLingui();
  const headingId = useId();
  const reasonId = useId();
  const hidden = useLauncherOptions((state) => state.hidden);
  const actions: LauncherAction[] = [
    { id: "terminal", label: t`Terminal`, icon: <TerminalIcon />, launch: () => onLaunch?.("terminal") },
    { id: "side-chat", label: t`Side chat`, icon: <NewChatIcon />, launch: onChat, disabled: chatPending },
    { id: "browser", label: t`Browser`, icon: <BrowserIcon />, launch: () => onLaunch?.("browser") },
    { id: "files", label: t`Files`, icon: <FilesIcon />, launch: onBrowseFiles, disabled: !filesAvailable },
    {
      id: "changes",
      label: t`Changes`,
      icon: <FileDiff size={16} strokeWidth={1.5} aria-hidden="true" />,
      launch: onReviewChanges,
    },
  ];

  return (
    <div data-new-tab-scroll-root="true" className="right-panel-launcher-scroll">
      <div className="right-panel-launcher">
        {search ?? <LauncherSearch filesAvailable={filesAvailable} />}
        <section aria-labelledby={headingId} className="right-panel-launcher-open">
          <div className="right-panel-launcher-open-header justify-between">
            <h3 id={headingId} className="right-panel-launcher-heading">{t`Open`}</h3>
            <LauncherOptions actions={actions} />
          </div>
          <div className="right-panel-launcher-grid">
            {actions
              .filter((action) => !hidden.includes(action.id))
              .map(({ id, label, icon, disabled, launch }) => (
                <LauncherCard
                  key={id}
                  icon={icon}
                  disabled={disabled}
                  aria-describedby={id === "files" && disabled ? reasonId : undefined}
                  onClick={launch}
                >
                  {label}
                </LauncherCard>
              ))}
          </div>
          {filesAvailable ? null : (
            <p id={reasonId} className="right-panel-launcher-hint">{t`Select a project to browse files.`}</p>
          )}
        </section>
      </div>
    </div>
  );
}
