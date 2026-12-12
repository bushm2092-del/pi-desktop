import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { usePreferences, useUpdatePreferences } from "./preferences";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Segmented } from "@pi-desktop/ui/components/segmented";
import { SettingRow, SettingRows, Switch } from "./settings-controls";

export function NotificationSettings() {
  const { t } = useLingui();
  const notificationSettingTitle = t`Background notifications`;
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const permission = typeof Notification === "undefined" ? "unsupported" : Notification.permission;

  async function change(next: boolean) {
    setError(false);
    if (!next || permission === "granted") {
      update.mutate({ notifications: next });
      return;
    }
    setPending(true);
    try {
      update.mutate({ notifications: (await Notification.requestPermission()) === "granted" });
    } catch {
      setError(true);
    } finally {
      setPending(false);
    }
  }

  const description = {
    unsupported: t`System notifications are unavailable in this environment`,
    denied: t`Allow notifications in your browser or system settings`,
    default: t`You'll be asked for permission when you turn this on`,
    granted: t`Show system notifications when Pi Desktop is in the background`,
  }[permission];

  return (
    <>
      <SettingRows>
        <SettingRow title={notificationSettingTitle} description={description}>
          <Switch
            label={notificationSettingTitle}
            checked={!!preferences.data?.notifications && permission === "granted"}
            onChange={(next) => void change(next)}
            disabled={
              pending ||
              update.isPending ||
              !preferences.data ||
              preferences.isPlaceholderData ||
              permission === "unsupported" ||
              permission === "denied"
            }
          />
        </SettingRow>
        <SettingRow title={t`Notification events`}>
          <Segmented
            label={t`Notification events`}
            value={preferences.data?.notificationEvents ?? "complete"}
            options={[
              { value: "complete", label: t`Completed` },
              { value: "failed", label: t`Failed` },
              { value: "all", label: t`All` },
            ]}
            disabled={update.isPending || preferences.isPlaceholderData || !preferences.data?.notifications}
            onValueChange={(notificationEvents) => update.mutate({ notificationEvents })}
          />
        </SettingRow>
      </SettingRows>
      {error || update.error ? (
        <Alert variant="danger" className="mt-3">
          {(update.error ? errorMessage(update.error) : undefined) ??
            t`Could not request notification permission`}
        </Alert>
      ) : null}
    </>
  );
}
