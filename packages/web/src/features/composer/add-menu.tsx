import { useLingui } from "@lingui/react/macro";
import { FilePlus, FolderPlus, ImagePlus } from "lucide-react";
import { ComposerButton } from "@pi-desktop/ui/components/composer-button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { PlusCompactIcon, PlusIcon } from "@/components/icons";
import { useWorkspaceStore } from "../workspace/store";
import styles from "../../components/icon-source.module.css";

export function AddMenu({ onPickImages, onPickFile }: { onPickImages: () => void; onPickFile?: () => void }) {
  const { t } = useLingui();
  const set = useWorkspaceStore((state) => state.set);
  return (
    <Menu>
      <MenuTrigger asChild>
        <ComposerButton
          variant="icon"
          aria-label={onPickFile ? t`Add images, files, or a project` : t`Add images or a project`}
          data-composer-navigation-target="add-context"
        >
          <span className={styles.compactSource} aria-hidden="true">
            <PlusCompactIcon />
          </span>
          <span className={styles.leadingSource} aria-hidden="true">
            <PlusIcon />
          </span>
        </ComposerButton>
      </MenuTrigger>
      <MenuContent
        align="start"
        side="top"
        size="sm"
        className="w-[min(36rem,calc(100dvw-32px))] max-w-(--radix-dropdown-menu-content-available-width) max-h-(--radix-dropdown-menu-content-available-height)"
      >
        <MenuLabel>{t`Add`}</MenuLabel>
        <MenuItem
          icon={<ImagePlus size={16} strokeWidth={1.75} />}
          onSelect={onPickImages}
        >
          {t`Add images`}
        </MenuItem>
        {onPickFile ? (
          <MenuItem icon={<FilePlus size={16} />} onSelect={onPickFile}>
            {t`Reference project files`}
          </MenuItem>
        ) : null}
        <MenuItem
          icon={<FolderPlus size={16} strokeWidth={1.75} />}
          description={t`Choose a project for the new chat`}
          onSelect={() => set({ createProjectOpen: true })}
        >
          {t`Add project`}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
