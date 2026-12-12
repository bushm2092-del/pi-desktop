import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import type { LocalePreference, WorkspacePreferences } from "@pi-desktop/protocol";
import { DesktopPowerSettings } from "./desktop-power-settings";
import { usePreferences, useUpdatePreferences } from "./preferences";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Segmented, type SegmentedOption } from "@pi-desktop/ui/components/segmented";
import { SettingRow, SettingRows, Switch } from "./settings-controls";

export function GeneralPanel() {
  const { t } = useLingui();
  const power = rendererPlatform.desktopPower();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const local = usePreferences("local");
  const updateLocale = useUpdatePreferences("local");
  const languageTitle = t`Language`;
  const sendWithEnterTitle = t`Send with Enter`;
  return (
    <>
      <SettingRows>
        <SettingRow title={languageTitle} description={t`Choose the language used in Pi Desktop`}>
          <Segmented<LocalePreference>
            label={languageTitle}
            value={local.data?.locale ?? "system"}
            options={[
              { value: "system", label: t`System` },
              { value: "en", label: "English" },
              { value: "zh-CN", label: "简体中文" },
            ]}
            onValueChange={(locale) => updateLocale.mutate({ locale })}
            disabled={updateLocale.isPending || !local.data || local.isPlaceholderData}
          />
        </SettingRow>
        <SettingRow
          title={sendWithEnterTitle}
          description={t`When off, press ⌘/Ctrl + Enter to send or Enter for a new line`}
        >
          <Switch
            label={sendWithEnterTitle}
            checked={preferences.data?.sendWithEnter ?? true}
            onChange={(next) => update.mutate({ sendWithEnter: next })}
            disabled={update.isPending || !preferences.data || preferences.isPlaceholderData}
          />
        </SettingRow>
      </SettingRows>
      <PreferenceError error={updateLocale.error} />
      <PreferenceError error={update.error} />
      {power && <DesktopPowerSettings power={power} />}
    </>
  );
}

export function AppearancePanel() {
  const { t } = useLingui();
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const themeTitle = t`Theme`;
  const themeOptions: readonly SegmentedOption<WorkspacePreferences["theme"]>[] = [
    { value: "system", label: t`System` },
    { value: "light", label: t`Light` },
    { value: "dark", label: t`Dark` },
  ];
  return (
    <>
      <SettingRows>
        <SettingRow title={themeTitle} description={t`Choose light, dark, or follow the system`}>
          <Segmented
            label={themeTitle}
            value={(update.isPending ? update.variables.theme : preferences.data?.theme) ?? "light"}
            options={themeOptions}
            onValueChange={(next) => update.mutate({ theme: next })}
            disabled={!preferences.data || preferences.isPlaceholderData}
          />
        </SettingRow>
        <SettingRow title={t`Chat text size`}>
          <Segmented
            label={t`Chat text size`}
            value={preferences.data?.chatFontSize ?? "default"}
            options={[
              { value: "small", label: t`Small` },
              { value: "default", label: t`Default` },
              { value: "large", label: t`Large` },
            ]}
            onValueChange={(chatFontSize) => update.mutate({ chatFontSize })}
            disabled={preferences.isPlaceholderData || update.isPending}
          />
        </SettingRow>
        <SettingRow title={t`Sidebar density`}>
          <Segmented
            label={t`Sidebar density`}
            value={preferences.data?.density ?? "default"}
            options={[
              { value: "compact", label: t`Compact` },
              { value: "default", label: t`Default` },
              { value: "comfortable", label: t`Comfortable` },
            ]}
            onValueChange={(density) => update.mutate({ density })}
            disabled={preferences.isPlaceholderData || update.isPending}
          />
        </SettingRow>
      </SettingRows>
      <PreferenceError error={update.error} />
    </>
  );
}

function PreferenceError({ error }: { error: Error | null }) {
  return error ? (
    <Alert variant="danger" className="mt-3">
      {errorMessage(error)}
    </Alert>
  ) : null;
}
