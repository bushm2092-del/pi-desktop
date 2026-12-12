import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { Button } from "@pi-desktop/ui/components/button";
import { Segmented } from "@pi-desktop/ui/components/segmented";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { ArrowLeft, Copy, FileDiff, MoreHorizontal, RefreshCw, WrapText } from "lucide-react";
import type { ProjectFilesScope } from "../../files/project-file-search";
import { PathLabel } from "../files/dsh/PathLabel";
import { OpenInAppButton } from "../files/open-in-app-button";
import { FilesIcon } from "../icons";
import css from "./file-editor.module.css";

export type FileViewMode = "preview" | "source" | "edit" | "diff";

export function FileToolbar({
  path,
  scope,
  active,
  mode,
  canEdit,
  hasSource,
  canDiff,
  tree,
  wrap,
  canSave,
  busy,
  hasText,
  onMode,
  onTree,
  onWrap,
  onCopy,
  onReload,
  onSave,
  onBack,
}: {
  path: string;
  scope: ProjectFilesScope;
  active: boolean;
  mode: FileViewMode;
  canEdit: boolean;
  hasSource: boolean;
  canDiff: boolean;
  tree: boolean;
  wrap: boolean;
  canSave: boolean;
  busy: boolean;
  hasText: boolean;
  onMode(mode: FileViewMode): void;
  onTree(): void;
  onWrap(): void;
  onCopy(): void;
  onReload(): void;
  onSave(): void;
  onBack?: () => void;
}) {
  const { t } = useLingui();

  return (
    <header className={css.toolbar}>
      <div className={css.location}>
        <PathLabel path={path} dir="ltr" />
        <IconButton
          size="sm"
          radius="md"
          variant="transparent"
          aria-label={t`Show file tree`}
          aria-pressed={tree}
          selected={tree}
          onClick={onTree}
        >
          <FilesIcon className="text-secondary" />
        </IconButton>
      </div>
      <div className={css.actions}>
        <OpenInAppButton path={path} scope={scope} active={active} />
        <Segmented
          label={t`File view`}
          size="sm"
          radius="md"
          value={mode}
          onValueChange={onMode}
          options={[
            { value: "preview", label: t`Preview` },
            ...(hasSource ? [{ value: "source" as const, label: t`Source code` }] : []),
            ...(canDiff
              ? [{ value: "diff" as const, label: t`Changes`, icon: <FileDiff aria-hidden="true" size={14} /> }]
              : []),
            ...(canEdit ? [{ value: "edit" as const, label: t`Edit` }] : []),
          ]}
        />
        <div className="flex shrink-0 items-center gap-1">
          {(mode === "edit" || canSave) && (
            <Button
              size="sm"
              radius="md"
              variant="solid"
              color="primary"
              disabled={!canSave || busy}
              onClick={onSave}
            >
              {t`Save`}
            </Button>
          )}
          <Menu>
            <MenuTrigger asChild>
              <IconButton size="sm" radius="md" variant="transparent" aria-label={t`File options`}>
                <MoreHorizontal aria-hidden="true" />
              </IconButton>
            </MenuTrigger>
            <MenuContent align="end">
              <MenuItem
                icon={<RefreshCw size={14} />}
                disabled={busy}
                onSelect={onReload}
              >{t`Refresh`}</MenuItem>
              <MenuItem
                icon={<Copy size={14} />}
                disabled={!hasText}
                onSelect={onCopy}
              >{t`Copy file contents`}</MenuItem>
              <MenuItem icon={<WrapText size={14} />} disabled={!hasText} onSelect={onWrap}>
                {wrap ? t`Turn off word wrap` : t`Turn on word wrap`}
              </MenuItem>
              {onBack && (
                <MenuItem icon={<ArrowLeft size={14} />} onSelect={onBack}>{t`Back to message`}</MenuItem>
              )}
            </MenuContent>
          </Menu>
        </div>
      </div>
    </header>
  );
}
