import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { useRightPanelStore } from "../right-panel/store";
import { useWorkspaceStore } from "../workspace/store";
import { usePreferences, useUpdatePreferences } from "./preferences";
import { SettingRow, SettingSection, Switch } from "./settings-controls";

const packageCatalogUrl = "https://pi.dev/packages";

export function PluginSettings() {
  const { t } = useLingui();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const browser = t`Browser automation`;
  const codeMode = t`CodeMode`;
  const disabled = !preferences.isSuccess || preferences.isPlaceholderData || update.isPending;
  const error = update.error ?? preferences.error;

  return (
    <div className="flex flex-col gap-3">
      <SettingSection>
        <SettingRow title={t`Pi Package Catalog`}>
          <Button variant="outline" size="sm" asChild>
            <a
              href={packageCatalogUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey ||
                  !rendererPlatform.desktopBrowser()
                ) return;
                event.preventDefault();
                useRightPanelStore.getState().createStandaloneBrowser(packageCatalogUrl);
                useWorkspaceStore.getState().set({ settingsOpen: false });
              }}
            >
              {t`Browse packages`}
            </a>
          </Button>
        </SettingRow>
      </SettingSection>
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
      {error ? (
        <Alert variant="danger">
          {errorMessage(error)}
        </Alert>
      ) : null}
    </div>
  );
}
