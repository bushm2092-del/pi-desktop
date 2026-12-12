import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { CopyIcon } from "@pi-desktop/ui/components/icons";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { Eye, EyeOff } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@/i18n/error-message";
import type { ProjectFilesScope } from "../../files/project-file-search";
import { MoreIcon } from "../icons";
import { FilesGlyph } from "./dsh/file-icons";
import { PathLabel } from "./dsh/PathLabel";
import css from "./files-panel.module.css";
import { OpenInAppButton } from "./open-in-app-button";

export function FilesToolbar({
  path,
  scope,
  active,
  busy,
  searchOpen,
  showHidden,
  onRefresh,
  onSearchToggle,
  onHiddenToggle,
}: {
  path?: string;
  scope: ProjectFilesScope;
  active: boolean;
  busy: boolean;
  searchOpen: boolean;
  showHidden: boolean;
  onRefresh: () => void;
  onSearchToggle: () => void;
  onHiddenToggle: () => void;
}) {
  const { t } = useLingui();
  const location = useMutation({
    mutationFn: (path: string) => navigator.clipboard.writeText(path),
  });
  const refreshLabel = t`Refresh`;
  const searchLabel = t`Search workspace files`;
  const optionsLabel = t`File options`;
  const VisibilityIcon = showHidden ? EyeOff : Eye;

  return (
    <>
      <div className={css.header} data-files-toolbar>
        <PathLabel path={path ?? t`Project root`} className={css.path} dir="ltr" />
        <IconButton
          size="sm"
          radius="md"
          variant="transparent"
          aria-label={refreshLabel}
          title={refreshLabel}
          disabled={!path || busy}
          onClick={onRefresh}
        >
          <FilesGlyph name="refresh-outline" className="flex" />
        </IconButton>
        <IconButton
          size="sm"
          radius="md"
          variant="transparent"
          aria-label={searchLabel}
          title={searchLabel}
          aria-expanded={searchOpen}
          selected={searchOpen}
          onClick={onSearchToggle}
        >
          <FilesGlyph name="search-outline" className="flex" />
        </IconButton>
        <OpenInAppButton path={path} scope={scope} active={active} />
        <div>
          <Menu>
            <MenuTrigger asChild>
              <IconButton size="sm" radius="md" variant="transparent" aria-label={optionsLabel} title={optionsLabel}>
                <MoreIcon />
              </IconButton>
            </MenuTrigger>
            <MenuContent
              align="end"
              className="min-w-40 [--app-menu-item-height:calc(var(--spacing)*8)] [--spacing-menu-item-content:calc(var(--spacing)*2)]"
            >
              <MenuItem
                icon={
                  <VisibilityIcon size={16} strokeWidth={1.5} className="text-secondary" aria-hidden="true" />
                }
                onSelect={onHiddenToggle}
              >
                {showHidden ? t`Hide hidden files` : t`Show hidden files`}
              </MenuItem>
              <MenuItem
                icon={<CopyIcon className="size-4 text-secondary" />}
                disabled={!path || location.isPending}
                onSelect={() => path && location.mutate(path)}
              >
                {t`Copy path`}
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </div>
      {location.error ? (
        <p role="alert" className="px-3 text-xs text-(--color-text-danger)">
          {errorMessage(location.error)}
        </p>
      ) : null}
    </>
  );
}
