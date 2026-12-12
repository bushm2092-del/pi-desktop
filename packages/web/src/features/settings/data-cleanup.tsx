import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@pi-desktop/ui/components/dialog";
import { Button } from "@pi-desktop/ui/components/button";
import { useComposerOptions } from "../composer/composer-options";
import { useRunNotices } from "../conversation/run-notice-store";
import { useWorkspaceStore } from "../workspace/store";
import { SettingRow, SettingRows } from "./settings-controls";

export function DataCleanup() {
  const { t } = useLingui();
  const [open, setOpen] = useState(false);
  return (
    <SettingRows>
      <SettingRow
        title={t`Clear local data`}
        description={t`Clear drafts, attachment references, and local notifications for this window.`}
      >
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>{t`Clear…`}</Button>
          </DialogTrigger>
          <DialogContent className="w-[min(440px,calc(100vw-32px))]">
            <div className="flex flex-col gap-3 p-6">
              <DialogTitle>{t`Clear local data`}</DialogTitle>
              <DialogDescription>
                {t`This clears unsent drafts, pending images, file references, and local notifications. Sent messages are kept in Pi sessions.`}
              </DialogDescription>
              <div className="flex justify-end gap-2">
                <DialogClose asChild>
                  <Button>{t`Cancel`}</Button>
                </DialogClose>
                <Button
                  variant="solid"
                  color="danger"
                  onClick={() => {
                    useWorkspaceStore.getState().set({ drafts: {}, draftImages: {} });
                    useComposerOptions.setState({ references: {} });
                    useRunNotices.getState().clear();
                    setOpen(false);
                  }}
                >
                  {t`Clear`}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </SettingRow>
      <SettingRow
        title={t`Archived conversations`}
        description={t`Restore or delete chats from the archive.`}
      >
        <Button onClick={() => useWorkspaceStore.getState().set({ settingsSection: "archived" })}>
          {t`View archive`}
        </Button>
      </SettingRow>
    </SettingRows>
  );
}
