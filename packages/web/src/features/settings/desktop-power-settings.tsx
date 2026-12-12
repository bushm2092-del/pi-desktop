import { useLingui } from "@lingui/react/macro";
import type { DesktopPower } from "@pi-desktop/platform/renderer";
import { useMutation, useQuery } from "@tanstack/react-query";
import { workspaceConnection } from "../rpc/workspaces";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Segmented } from "@pi-desktop/ui/components/segmented";
import { SettingRow, SettingRows, Switch } from "./settings-controls";

const powerModeKey = ["desktop", "power-mode"] as const;

export function DesktopPowerSettings({ power }: { power: DesktopPower }) {
  const { t } = useLingui();
  const { cache } = workspaceConnection(null);
  const mode = useQuery({ queryKey: powerModeKey, queryFn: () => power.getMode() }, cache);
  const update = useMutation(
    {
      mutationFn: power.setMode,
      onSuccess: (next) => cache.setQueryData(powerModeKey, next),
    },
    cache,
  );
  const title = t`Prevent automatic sleep`;
  const powerModeTitle = t`Power mode`;
  const activeMode = mode.data === "system" ? undefined : mode.data;

  return (
    <div className="mt-5">
      <SettingRows>
        <SettingRow
          title={title}
          description={t`Keep the computer awake for local tasks and paired phones while Pi Desktop runs.`}
        >
          <Switch
            label={title}
            checked={activeMode !== undefined}
            onChange={(enabled) => update.mutate(enabled ? "keep-awake" : "system")}
            disabled={!mode.data || update.isPending}
          />
        </SettingRow>
        {activeMode && (
          <SettingRow title={powerModeTitle}>
            <Segmented
              label={powerModeTitle}
              value={activeMode}
              options={[
                { value: "keep-awake", label: t`Keep awake` },
                { value: "keep-display-on", label: t`Keep screen on` },
              ]}
              onValueChange={(next) => update.mutate(next)}
              disabled={update.isPending}
            />
          </SettingRow>
        )}
      </SettingRows>
      {mode.isError || update.isError ? (
        <Alert variant="danger" className="mt-2">
          {mode.isError ? t`Could not load the power setting.` : t`Could not save the power setting.`}
        </Alert>
      ) : null}
    </div>
  );
}
