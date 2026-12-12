import { useLingui } from "@lingui/react/macro";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { shortcutActions } from "../shortcuts/registry";
import type { ComponentType } from "react";
import { RemoteHostSettings } from "../remote/remote-host-settings";
import type { SettingsSection } from "../workspace/store";
import { ShortcutsPanel } from "../shortcuts/shortcuts-panel";
import { ArchivedChatsPanel } from "./archived/archived-chats-panel";
import { NotificationSettings } from "./notification-settings";
import { AppearancePanel, GeneralPanel } from "./preference-panels";
import { DataCleanup } from "./data-cleanup";
import { IntegrationsPanel } from "./integrations/integrations-panel";
import { ModelProviderSettings } from "./model-providers/model-provider-settings";
import { PluginSettings } from "./plugin-settings";

export interface SettingsSectionDefinition {
  id: SettingsSection;
  label: string;
  keywords: string;
  Panel: ComponentType;
  /** 页头右侧操作区，例如范围切换。 */
  Actions?: ComponentType;
  /** 内容居中并占满可用高度，由面板自己管理列表滚动。 */
  contained?: boolean;
}

export interface SettingsGroup {
  id: string;
  label: string;
  sections: readonly SettingsSectionDefinition[];
}

export function useSettingsGroups(): readonly SettingsGroup[] {
  const { t, i18n } = useLingui();
  const powerKeywords = rendererPlatform.desktopPower()
    ? t`prevent automatic sleep keep awake keep screen on power`
    : "";
  return [
    {
      id: "app",
      label: t`App`,
      sections: [
        {
          id: "general",
          label: t`General`,
          keywords: `${t`language English Chinese send with Enter newline keyboard`} ${powerKeywords}`,
          Panel: GeneralPanel,
        },
        {
          id: "appearance",
          label: t`Appearance`,
          keywords: t`theme light dark system text size density`,
          Panel: AppearancePanel,
        },
        {
          id: "notifications",
          label: t`Notifications`,
          keywords: t`reminders background permissions`,
          Panel: NotificationSettings,
        },
        {
          id: "shortcuts",
          label: t`Keyboard shortcuts`,
          keywords: [
            t`shortcut hotkey keyboard`,
            ...shortcutActions.map((action) => i18n._(action.title)),
          ].join(" "),
          Panel: ShortcutsPanel,
        },
        {
          id: "remote",
          label: t`Remote connections`,
          keywords: t`host server public relay WebSocket WSS run location`,
          Panel: RemoteHostSettings,
        },
      ],
    },
    {
      id: "resources",
      label: t`Agent resources`,
      sections: [
        {
          id: "models",
          label: t`Models and providers`,
          keywords: t`API key OAuth subscription model catalog custom endpoint`,
          Panel: ModelProviderSettings,
          contained: true,
        },
        {
          id: "integrations",
          label: t`Integrations`,
          keywords: t`servers tools connections mcp skills`,
          Panel: IntegrationsPanel,
          contained: true,
        },
        {
          id: "plugins",
          label: t`Plugins`,
          keywords: t`extension browser automation codemode scripts tools`,
          Panel: PluginSettings,
        },
      ],
    },
    {
      id: "data",
      label: t`Data and privacy`,
      sections: [
        {
          id: "archived",
          label: t`Archived chats`,
          keywords: t`archive archived delete unarchive restore`,
          Panel: ArchivedChatsPanel,
        },
        {
          id: "cleanup",
          label: t`Data cleanup`,
          keywords: t`clear drafts images notifications cache`,
          Panel: DataCleanup,
        },
      ],
    },
  ];
}
