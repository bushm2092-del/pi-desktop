import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { SettingRows } from "../settings/settings-controls";
import { shortcutActions } from "./registry";
import { ShortcutRow } from "./shortcut-row";

export function ShortcutsPanel() {
  const { t, i18n } = useLingui();
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const actions = shortcutActions
    .map((action) => ({
      id: action.id,
      title: i18n._(action.title),
      description: i18n._(action.description),
    }))
    .filter(({ title, description }) => `${title} ${description}`.toLowerCase().includes(term));
  return (
    <div className="flex flex-col gap-4">
      <SearchInput
        label={t`Search shortcuts`}
        placeholder={t`Search shortcuts`}
        className="h-8"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <p className="text-sm text-tertiary">
        {t`Use the pencil to record a shortcut, the trash icon to clear it, or Restore default to reset it.`}
      </p>
      <SettingRows>
        {actions.length ? (
          actions.map((action) => <ShortcutRow key={action.id} action={action} />)
        ) : (
          <p role="status" className="py-8 text-center text-sm text-tertiary">
            {t`No matching shortcuts`}
          </p>
        )}
      </SettingRows>
    </div>
  );
}
