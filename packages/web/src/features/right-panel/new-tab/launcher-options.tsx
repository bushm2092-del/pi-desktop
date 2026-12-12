import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { MoreIcon } from "@pi-desktop/ui/components/icons";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@pi-desktop/ui/components/menu";
import type { ReactNode } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { PinIcon } from "@/components/icons";

export interface LauncherAction {
  id: string;
  label: string;
  icon: ReactNode;
  disabled?: boolean;
  launch?: () => void;
}

export const useLauncherOptions = create(
  persist<{
    hidden: string[];
    toggle: (id: string) => void;
    reset: () => void;
  }>(
    (set) => ({
      hidden: [],
      toggle: (id) =>
        set(({ hidden }) => ({
          hidden: hidden.includes(id) ? hidden.filter((item) => item !== id) : [...hidden, id],
        })),
      reset: () => set({ hidden: [] }),
    }),
    { name: "pi-desktop.launcher" },
  ),
);

export function LauncherOptions({ actions }: { actions: LauncherAction[] }) {
  const { t } = useLingui();
  const { hidden, toggle, reset } = useLauncherOptions();
  return (
    <Menu>
      <MenuTrigger asChild>
        <IconButton size="sm" aria-label={t`More actions`}>
          <MoreIcon />
        </IconButton>
      </MenuTrigger>
      <MenuContent align="end">
        {actions.map(({ id, label, icon, disabled, launch }) => {
          const pinned = !hidden.includes(id);
          return (
            <div key={id} className="flex items-center">
              <MenuItem className="flex-1" icon={icon} disabled={disabled} onSelect={launch}>
                {label}
              </MenuItem>
              <MenuItem
                aria-label={pinned ? t`Unpin ${label}` : t`Pin ${label}`}
                className="shrink-0"
                onSelect={(event) => {
                  event.preventDefault();
                  toggle(id);
                }}
              >
                <PinIcon className={pinned ? "text-secondary" : "text-tertiary opacity-50"} />
              </MenuItem>
            </div>
          );
        })}
        <MenuSeparator />
        <MenuItem disabled={!hidden.length} onSelect={reset}>{t`Reset to defaults`}</MenuItem>
      </MenuContent>
    </Menu>
  );
}
