import { useLingui } from "@lingui/react/macro";
import { useRef, useState } from "react";
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pi-desktop/ui/components/dialog";
import { SettingsPaneHeader } from "@pi-desktop/ui/components/settings-pane-header";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useWorkspaceStore } from "../workspace/store";
import { SettingsNavigation } from "./settings-navigation";
import { useSettingsGroups } from "./settings-sections";
import styles from "./settings-dialog.module.css";

function SettingsBody() {
  const { t } = useLingui();
  const current = useWorkspaceStore((state) => state.settingsSection);
  const set = useWorkspaceStore((state) => state.set);
  const [query, setQuery] = useState("");
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const groups = useSettingsGroups()
    .map((group) => ({
      ...group,
      sections: group.sections.filter(({ label, keywords }) =>
        terms.every((term) => `${label} ${keywords}`.toLowerCase().includes(term)),
      ),
    }))
    .filter((group) => group.sections.length);
  const matches = groups.flatMap((group) => group.sections);
  const selected = matches.find(({ id }) => id === current) ?? matches[0];
  const Panel = selected?.Panel;
  const Actions = selected?.Actions;

  return (
    <div className={styles.layout}>
      <SettingsNavigation
        groups={groups}
        selected={selected?.id}
        query={query}
        onSearch={setQuery}
        onSelect={(section) => set({ settingsSection: section })}
      />
      <div key={selected?.id} className="flex min-h-0 min-w-0 flex-col overflow-hidden">
        {selected && (
          <div className={styles.paneHeader}>
            <div className={cn(styles.column, "pe-6")}>
              <SettingsPaneHeader title={selected.label} actions={Actions && <Actions />} />
            </div>
          </div>
        )}
        <div
          role="region"
          aria-label={selected?.label ?? t`Settings content`}
          tabIndex={selected?.contained ? undefined : 0}
          className={cn(
            styles.paneBody,
            "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
            selected?.contained ? "overflow-hidden" : "overflow-y-auto",
          )}
        >
          <div className={cn(styles.column, selected?.contained && "flex h-full min-h-0 flex-col")}>
            {Panel ? (
              <Panel />
            ) : (
              <p role="status" className="py-12 text-center text-sm text-tertiary">
                {t`No matching settings`}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsDialog() {
  const { t } = useLingui();
  const open = useWorkspaceStore((state) => state.settingsOpen);
  const set = useWorkspaceStore((state) => state.set);
  const opener = useRef<HTMLElement>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => set({ settingsOpen: next })}>
      <DialogContent
        className={styles.dialog}
        onOpenAutoFocus={() => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus();
        }}
      >
        <DialogTitle className="sr-only">{t`Settings`}</DialogTitle>
        <DialogDescription className="sr-only">{t`Pi Desktop preferences`}</DialogDescription>
        <DialogCloseButton className="end-3 top-3" />
        {open ? <SettingsBody /> : null}
      </DialogContent>
    </Dialog>
  );
}
