import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useRef, useState } from "react";
import { FileEntryIcon } from "../right-panel/files/file-entry-icon";
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pi-desktop/ui/components/dialog";
import { Button } from "@pi-desktop/ui/components/button";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { splitProjectFileSearch, useProjectFiles } from "./project-file-search";

export function ProjectFilePicker({
  projectId,
  threadId,
  title,
  initialSearch,
  selectFolders,
  onPick,
  onClose,
}: {
  projectId: string | null;
  threadId?: string;
  title?: string;
  initialSearch?: string;
  selectFolders?: boolean;
  onPick(path: string): void;
  onClose(): void;
}) {
  const { t } = useLingui();
  const searchInput = useRef<HTMLInputElement>(null);
  const [{ trail, filter }, setLocation] = useState(() => splitProjectFileSearch(initialSearch ?? ""));
  const path = trail.at(-1) ?? "";
  const entries = useProjectFiles({ projectId, threadId }, path);
  const search = filter.trim().toLocaleLowerCase();
  const visibleEntries = entries.data?.filter(
    (item) => !search || item.name.toLocaleLowerCase().includes(search),
  );

  function navigate(next: string[]) {
    setLocation({ trail: next, filter: "" });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className="w-[min(540px,calc(100dvw-32px))]"
        onOpenAutoFocus={(event) => {
          if (!searchInput.current) return;
          event.preventDefault();
          searchInput.current.focus();
        }}
      >
        <div className="flex max-h-[75dvh] flex-col gap-3 p-5">
          <DialogTitle className={title ? "pe-10" : undefined}>
            {title ?? t`Reference project files`}
          </DialogTitle>
          {title ? <DialogCloseButton /> : null}
          <DialogDescription className="truncate">{path || t`Project root`}</DialogDescription>
          {initialSearch !== undefined ? (
            <SearchInput
              ref={searchInput}
              label={t`Filter files in this folder`}
              placeholder={t`Filter files in this folder`}
              value={filter}
              onChange={(event) => setLocation({ trail, filter: event.target.value })}
            />
          ) : null}
          {path ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => navigate(trail.slice(0, -1))}>{t`Go up one level`}</Button>
              <Button onClick={() => navigate([])}>{t`Project root`}</Button>
              {selectFolders && (
                <Button onClick={() => onPick(`${path}/`)}>{t`Reference this folder`}</Button>
              )}
            </div>
          ) : null}
          <div className="min-h-0 overflow-auto">
            {visibleEntries?.map((item) => (
              <button
                type="button"
                key={item.path}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-start hover:bg-secondary-ghost-hover"
                onClick={() => (item.directory ? navigate([...trail, item.path]) : onPick(item.path))}
              >
                <FileEntryIcon name={item.name} directory={item.directory} />
                {item.name}
              </button>
            ))}
            {!visibleEntries?.length ? (
              <p className="text-sm text-tertiary">
                {(entries.error ? errorMessage(entries.error) : undefined) ??
                  (entries.isPending
                    ? t`Loading…`
                    : search
                      ? t`No matching files in this folder`
                      : t`No available files in this directory`)}
              </p>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
