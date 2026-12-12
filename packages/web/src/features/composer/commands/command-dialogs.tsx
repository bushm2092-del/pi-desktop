import { useLingui } from "@lingui/react/macro";
import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "@/i18n/error-message";
import type { ExportFormat, Thread } from "@pi-desktop/protocol";
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pi-desktop/ui/components/dialog";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { SessionTreeDialog } from "../../conversation/session-tree/session-tree-dialog";
import { SessionStats } from "../../conversation/conversation-usage";
import { exportFormats, useExportThread } from "../../conversation/export-thread";
import { RenameThreadDialog } from "../../threads/rename-thread-dialog";

export type CommandDialog = "name" | "session" | "tree" | "fork" | "export";

export function CommandDialogs({
  kind,
  thread,
  onClose,
  onDraft,
}: {
  kind: CommandDialog;
  thread: Thread;
  onClose(): void;
  onDraft(draft: string): void;
}) {
  const { t } = useLingui();
  if (kind === "name") {
    return (
      <RenameThreadDialog
        thread={thread}
        open
        onOpenChange={(open) => !open && onClose()}
        onCloseAutoFocus={() => {}}
      />
    );
  }
  if (kind === "tree" || kind === "fork") {
    return <SessionTreeDialog thread={thread} fork={kind === "fork"} onClose={onClose} onDraft={onDraft} />;
  }
  const titles = {
    session: t`Chat information`,
    export: t`Export chat`,
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[min(520px,calc(100dvw-32px))]">
        <div className="flex max-h-[75dvh] min-h-0 flex-col gap-3 p-5">
          <DialogTitle className="pe-9">{titles[kind]}</DialogTitle>
          <DialogCloseButton />
          <DialogDescription className="truncate">{thread.title}</DialogDescription>
          {kind === "session" ? (
            <SessionStats threadId={thread.id} />
          ) : (
            <ExportOptions threadId={thread.id} onClose={onClose} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ExportOptions({ threadId, onClose }: { threadId: string; onClose(): void }) {
  const { t } = useLingui();
  const exportThread = useExportThread();
  const save = useMutation({
    mutationFn: (format: ExportFormat) => exportThread(threadId, format),
    onSuccess: (saved) => {
      if (saved) onClose();
    },
  });
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(exportFormats) as ExportFormat[]).map((format) => (
          <Button key={format} disabled={save.isPending} onClick={() => save.mutate(format)}>
            {t`Export`} {exportFormats[format]}
          </Button>
        ))}
      </div>
      {save.error && (
        <Alert variant="danger">
          {errorMessage(save.error)}
        </Alert>
      )}
    </>
  );
}
