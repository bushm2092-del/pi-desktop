import { useLingui } from "@lingui/react/macro";
import { useRef, useState } from "react";
import { Plus, Server, Settings } from "lucide-react";
import { ComposerButton } from "@pi-desktop/ui/components/composer-button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { ComposerChevronIcon, ComputerIcon } from "@/components/icons";
import { useWorkspaceStore } from "../workspace/store";
import { RemoteHostDialog } from "./remote-host-dialog";
import { RemoteLocationItems } from "./remote-location-items";
import { activeHost, useRemoteHosts } from "./remote-hosts";
import { switchWorkspace } from "./switch-workspace";
import styles from "../../components/composer-dropdown.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";
import { iconClass } from "@pi-desktop/ui/lib/icon-class";

export function RemoteLocationMenu() {
  const { t } = useLingui();
  const host = useRemoteHosts(activeHost);
  const [adding, setAdding] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <ComposerButton
            ref={trigger}
            className={styles.composerFooterDropdown}
            aria-label={t`Run location: ${host?.name ?? t`This computer`}`}
          >
            <span
              className={styles.composerDropdownLabel}
              data-composer-dropdown-foreground="primary"
              data-composer-dropdown-presentation="inline"
            >
              <span className={styles.composerDropdownLabelIcon}>
                {host ? <Server size={16} strokeWidth={1.75} /> : <ComputerIcon />}
              </span>
              <span className="max-w-36 truncate sm:max-w-52">{host?.name ?? t`This computer`}</span>
              <ComposerChevronIcon className={cn(iconClass, "size-4 shrink-0 text-tertiary")} />
            </span>
          </ComposerButton>
        </MenuTrigger>
        <MenuContent
          align="start"
          side="top"
          className="max-h-80"
          onCloseAutoFocus={(event) => adding && event.preventDefault()}
        >
          <RemoteLocationItems host={host} onSelect={switchWorkspace} />
          <MenuSeparator />
          <MenuItem icon={<Plus size={16} />} onSelect={() => setAdding(true)}>
            {t`Add remote host…`}
          </MenuItem>
          <MenuItem
            icon={<Settings size={16} strokeWidth={1.75} />}
            onSelect={() =>
              useWorkspaceStore.getState().set({ settingsOpen: true, settingsSection: "remote" })
            }
          >
            {t`Manage remote connections`}
          </MenuItem>
        </MenuContent>
      </Menu>
      <RemoteHostDialog
        open={adding}
        onOpenChange={setAdding}
        connectOnAdd
        restoreFocus={() => trigger.current?.focus()}
      />
    </>
  );
}
