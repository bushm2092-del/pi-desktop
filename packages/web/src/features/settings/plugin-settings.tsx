import { Marketplace } from "./packages/marketplace";

import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { Alert } from "@pi-desktop/ui/components/alert";
import { usePreferences, useUpdatePreferences } from "./preferences";
import { SettingRow, SettingSection, Switch } from "./settings-controls";

export function PluginSettings() {
  return <Marketplace builtins={<BuiltinSettings />} />;
}

function BuiltinSettings() {
  const { t } = useLingui();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const browser = t`Browser automation`;
  const codeMode = t`CodeMode`;
  const disabled = !preferences.isSuccess || preferences.isPlaceholderData || update.isPending;
  const error = update.error ?? preferences.error;

  return (
    <div className="flex flex-col gap-3">
      <SettingSection title={t`Built-in capabilities`}>
        <SettingRow
          title={browser}
          description={t`Let the agent use the embedded browser in the local desktop app. This also works without CodeMode.`}
        >
          <Switch
            label={browser}
            checked={preferences.data?.browserAutomationEnabled ?? false}
            disabled={disabled}
            onChange={(browserAutomationEnabled) => update.mutate({ browserAutomationEnabled })}
          />
        </SettingRow>
        <SettingRow
          title={codeMode}
          description={t`Let the agent combine tool calls in a script. When browser automation is also enabled, scripts can use its browser API.`}
        >
          <Switch
            label={codeMode}
            checked={preferences.data?.codeModeEnabled ?? false}
            disabled={disabled}
            onChange={(codeModeEnabled) => update.mutate({ codeModeEnabled })}
          />
        </SettingRow>
      </SettingSection>
      <p className="text-sm text-tertiary">{t`Changes take effect the next time the agent starts a run.`}</p>
      {error ? <Alert variant="danger">{errorMessage(error)}</Alert> : null}
    </div>
  );
}
