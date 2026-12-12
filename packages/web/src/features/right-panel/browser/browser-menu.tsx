import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { CopyIcon, ExternalLinkIcon } from "@pi-desktop/ui/components/icons";
import { MoreIcon } from "../icons";

interface BrowserMenuProps {
  url: string | undefined;
  onReload: () => void;
  onOpenExternal: () => void;
  onCopyLink: () => void;
  onClose: () => void;
  /** 仅在桌面端且标签页尚未共享给 Agent 时提供。 */
  onShareWithAgent?: () => void;
}

/** 工具栏右侧的『⋯』菜单。 */
export function BrowserMenu({ url, onReload, onOpenExternal, onCopyLink, onClose, onShareWithAgent }: BrowserMenuProps) {
  const { t } = useLingui();
  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton size="sm" radius="full" iconSize="sm" aria-label={t`More actions`}>
          <MoreIcon />
        </IconButton>
      </MenuTrigger>
      <MenuContent align="end" className="min-w-[200px]">
        <MenuItem disabled={!url} onSelect={onReload}>
          {t`Reload`}
        </MenuItem>
        <MenuItem disabled={!url} icon={<ExternalLinkIcon />} onSelect={onOpenExternal}>
          {t`Open in external browser`}
        </MenuItem>
        <MenuItem disabled={!url} icon={<CopyIcon />} onSelect={onCopyLink}>
          {t`Copy link`}
        </MenuItem>
        <MenuSeparator />
        {onShareWithAgent ? <MenuItem onSelect={onShareWithAgent}>{t`Share with Agent`}</MenuItem> : null}
        <MenuItem onSelect={onClose}>{t`Close tab`}</MenuItem>
      </MenuContent>
    </Menu>
  );
}
