import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { SettingsIcon } from "lucide-react";
import { useWorkspaceStore } from "../workspace/store";

export function SettingsButton({ labelled = false }: { labelled?: boolean }) {
  const { t } = useLingui();
  const set = useWorkspaceStore((state) => state.set);
  const label = t`Settings`;
  const openSettings = () => set({ settingsOpen: true });
  const icon = <SettingsIcon strokeWidth={1.5} aria-hidden="true" />;

  if (labelled) {
    return (
      <Button
        size="md"
        iconSize="sm"
        className="w-full gap-2 px-row-x text-base text-default [&>span]:justify-start"
        aria-label={label}
        onClick={openSettings}
      >
        {icon}
        {label}
      </Button>
    );
  }

  return (
    <IconButton size="lg" iconSize="lg" aria-label={label} onClick={openSettings}>
      {icon}
    </IconButton>
  );
}
