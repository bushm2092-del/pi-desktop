import { useLingui } from "@lingui/react/macro";
import { Button } from "../button/button";
import { IconButton } from "../icon-button/icon-button";
import { MoreIcon } from "../icons/icons";
import { AnnotateRegionIcon, ChevronDownIcon, DownloadIcon, PlayIcon, ShareIcon } from "../icons/presentation-icons";
import { Menu, MenuCheckboxItem, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "../menu/menu";
import css from "./presentation-toolbar.module.css";

const zoomLevels = [25, 50, 100, 200] as const;
export type PresentationZoom = "fit" | (typeof zoomLevels)[number];
export type PresentationStart = "first" | "current";

interface PresentationToolbarProps {
  title: string;
  path?: string;
  ready: boolean;
  drawing: boolean;
  zoom: PresentationZoom;
  onAnnotate: () => void;
  onZoom: (zoom: PresentationZoom) => void;
  onPresent: (start: PresentationStart) => void;
  onDownload: () => void;
  onShare?: () => void;
  onReload?: () => void;
}

export function PresentationToolbar({ title, path, ready, drawing, zoom, onAnnotate, onZoom, onPresent, onDownload, onShare, onReload }: PresentationToolbarProps) {
  const { t } = useLingui();
  const fitLabel = t`Fit to window`;
  const presentLabel = t`Present`;
  const parent = path?.split(/[\\/]/).filter(Boolean).slice(-2).join(" / ");
  const fullPath = path ? `${path}${/[\\/]$/.test(path) ? "" : "/"}${title}` : title;

  return (
    <header className={css.toolbar}>
      <div className={css.breadcrumb} title={fullPath}>
        {parent && <span>{parent} /</span>}
        <strong>{title}</strong>
      </div>
      <div className={css.tools}>
        <IconButton size="sm" radius="full" variant="ghost" disabled={!ready} aria-label={t`Annotate slide`}
          className={css.annotationButton} aria-pressed={drawing} onClick={onAnnotate}>
          <AnnotateRegionIcon />
        </IconButton>
        <div className={css.group} data-divided role="group" aria-label={t`Presentation controls`}>
          <Menu modal={false}>
            <MenuTrigger asChild>
              <Button size="sm" radius="full" variant="ghost" disabled={!ready}>
                {zoom === "fit" ? fitLabel : `${zoom}%`}
                <ChevronDownIcon />
              </Button>
            </MenuTrigger>
            <MenuContent align="start" size="md" className="min-w-40">
              {zoomLevels.map((level) => (
                <MenuCheckboxItem key={level} checked={zoom === level} onSelect={() => onZoom(level)}>
                  {level}%
                </MenuCheckboxItem>
              ))}
              <MenuSeparator />
              <MenuCheckboxItem checked={zoom === "fit"} onSelect={() => onZoom("fit")}>{fitLabel}</MenuCheckboxItem>
            </MenuContent>
          </Menu>
          <Menu modal={false}>
            <MenuTrigger asChild>
              <Button size="sm" radius="full" variant="ghost" disabled={!ready} aria-label={presentLabel}>
                <PlayIcon />
                <span className={css.presentLabel}>{presentLabel}</span>
                <ChevronDownIcon />
              </Button>
            </MenuTrigger>
            <MenuContent align="end" size="md" className="min-w-40">
              <MenuItem onSelect={() => onPresent("first")}>{t`From beginning`}</MenuItem>
              <MenuItem onSelect={() => onPresent("current")}>{t`From current slide`}</MenuItem>
            </MenuContent>
          </Menu>
        </div>
        <div className={css.group}>
          <Menu modal={false}>
            <MenuTrigger asChild>
              <IconButton size="sm" radius="full" variant="ghost" aria-label={t`Download`}><DownloadIcon /></IconButton>
            </MenuTrigger>
            <MenuContent align="end" size="md" className="min-w-40">
              <MenuItem icon={<DownloadIcon />} onSelect={onDownload}>{t`Download original presentation`}</MenuItem>
            </MenuContent>
          </Menu>
          {onShare && (
            <IconButton size="sm" radius="full" variant="ghost" aria-label={t`Share presentation`} onClick={onShare}>
              <ShareIcon />
            </IconButton>
          )}
          {onReload && (
            <Menu modal={false}>
              <MenuTrigger asChild>
                <IconButton size="sm" radius="full" variant="ghost" aria-label={t`More actions`}><MoreIcon /></IconButton>
              </MenuTrigger>
              <MenuContent align="end" size="md" className="min-w-40">
                <MenuItem onSelect={onReload}>{t`Refresh presentation`}</MenuItem>
              </MenuContent>
            </Menu>
          )}
        </div>
      </div>
    </header>
  );
}
