import { useLingui } from "@lingui/react/macro";
import { FileDiff } from "lucide-react";
import { useId, type ReactNode } from "react";
import { BrowserIcon, FilesIcon, TerminalIcon } from "../icons";
import type { PanelTabKind } from "../store";
import { LauncherCard } from "./launcher-card";
import { LauncherSearch } from "./launcher-search";
import "./launcher.css";

interface LauncherProps {
  search?: ReactNode;
  filesAvailable: boolean;
  onLaunch?: (kind: PanelTabKind) => void;
  onBrowseFiles?: () => void;
  onReviewChanges?: () => void;
}

export function Launcher({ search, filesAvailable, onLaunch, onBrowseFiles, onReviewChanges }: LauncherProps) {
  const { t } = useLingui();
  const headingId = useId();
  const reasonId = useId();

  return (
    <div data-new-tab-scroll-root="true" className="right-panel-launcher-scroll">
      <div className="right-panel-launcher">
        {search ?? <LauncherSearch filesAvailable={filesAvailable} />}
        <section aria-labelledby={headingId} className="right-panel-launcher-open">
          <div className="right-panel-launcher-open-header">
            <h3 id={headingId} className="right-panel-launcher-heading">{t`Open`}</h3>
          </div>
          <div className="right-panel-launcher-grid">
            <LauncherCard icon={<TerminalIcon />} onClick={() => onLaunch?.("terminal")}>
              {t`Terminal`}
            </LauncherCard>
            <LauncherCard icon={<BrowserIcon />} onClick={() => onLaunch?.("browser")}>
              {t`Browser`}
            </LauncherCard>
            <LauncherCard
              icon={<FilesIcon />}
              disabled={!filesAvailable}
              aria-describedby={filesAvailable ? undefined : reasonId}
              onClick={onBrowseFiles}
            >
              {t`Files`}
            </LauncherCard>
            <LauncherCard icon={<FileDiff size={16} strokeWidth={1.5} aria-hidden="true" />} onClick={onReviewChanges}>
              {t`Changes`}
            </LauncherCard>
          </div>
          {filesAvailable ? null : (
            <p id={reasonId} className="right-panel-launcher-hint">{t`Select a project to browse files.`}</p>
          )}
        </section>
      </div>
    </div>
  );
}
