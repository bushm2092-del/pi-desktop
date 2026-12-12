import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import type { Thread } from "@pi-desktop/protocol";
import { Dialog } from "@pi-desktop/ui/components/dialog";
import { Input } from "@pi-desktop/ui/components/input";
import { useUpdateThread } from "./queries";
import { ThreadFormDialog, threadFormControlClass } from "./thread-form-dialog";

function RenameThreadForm({
  thread,
  onDone,
  onCloseAutoFocus,
}: {
  thread: Thread;
  onDone: () => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const { t } = useLingui();
  const [title, setTitle] = useState(thread.title);
  const update = useUpdateThread();
  const trimmed = title.trim();
  const canSave = !!trimmed && trimmed !== thread.title && !update.isPending;

  return (
    <ThreadFormDialog
      title={t`Rename chat`}
      description={t`Set a new title for this chat`}
      hideDescription
      submitLabel={t`Save`}
      submitDisabled={!canSave}
      error={update.error ? errorMessage(update.error) : undefined}
      onCloseAutoFocus={onCloseAutoFocus}
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) update.mutate({ id: thread.id, title: trimmed }, { onSuccess: onDone });
      }}
    >
      <Input
        autoFocus
        aria-label={t`Chat title`}
        className={threadFormControlClass}
        value={title}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setTitle(event.target.value)}
      />
    </ThreadFormDialog>
  );
}

export function RenameThreadDialog({
  thread,
  open,
  onOpenChange,
  onCloseAutoFocus,
}: {
  thread: Thread;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <RenameThreadForm
          thread={thread}
          onDone={() => onOpenChange(false)}
          onCloseAutoFocus={onCloseAutoFocus}
        />
      ) : null}
    </Dialog>
  );
}
