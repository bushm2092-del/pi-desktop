import { useLingui } from "@lingui/react/macro";
import { useEffect, useRef } from "react";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { cn } from "@pi-desktop/ui/lib/utils";
import type { SettingsSection } from "../workspace/store";
import type { SettingsGroup } from "./settings-sections";
import { SettingsNavigationIcon } from "./settings-navigation-icon";
import styles from "./settings-dialog.module.css";

export function SettingsNavigation({
  groups,
  selected,
  query,
  onSearch,
  onSelect,
}: {
  groups: readonly SettingsGroup[];
  selected?: SettingsSection;
  query: string;
  onSearch: (query: string) => void;
  onSelect: (section: SettingsSection) => void;
}) {
  const { t } = useLingui();
  const navigation = useRef<HTMLDivElement>(null);

  useEffect(() => {
    navigation.current
      ?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected]);

  return (
    <nav className={styles.sidebar} aria-label={t`Settings`}>
      <div className={styles.sidebarHeader}>
        <h2 className="ps-2 pe-9 text-base leading-6 font-semibold text-emphasis">{t`Settings`}</h2>
        <SearchInput
          className={styles.search}
          label={t`Search settings`}
          placeholder={t`Search settings`}
          value={query}
          onChange={(event) => onSearch(event.target.value)}
        />
      </div>
      <div className={cn(styles.navigation, "hide-scrollbar")} ref={navigation}>
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`settings-group-${group.id}`} className={styles.navGroup}>
            <h3
              id={`settings-group-${group.id}`}
              className={cn(styles.groupTitle, "px-2 pb-1 text-xs leading-5 text-tertiary")}
            >
              {group.label}
            </h3>
            <ul className="flex flex-col gap-1">
              {group.sections.map((section) => (
                <li key={section.id}>
                  <button
                    type="button"
                    aria-current={section.id === selected ? "page" : undefined}
                    onClick={() => onSelect(section.id)}
                    className="sidebar-item flex min-h-8 w-full cursor-interaction items-center gap-2 px-2 text-start text-sm whitespace-nowrap text-secondary hover:bg-secondary-ghost-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-secondary-ghost-hover aria-[current=page]:font-medium aria-[current=page]:text-default"
                  >
                    <SettingsNavigationIcon section={section.id} />
                    {section.label}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </nav>
  );
}
