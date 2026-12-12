import { useLingui } from "@lingui/react/macro";
import type { Thread } from "@pi-desktop/protocol";
import { Dialog, DialogBody, DialogCloseButton, DialogContent, DialogHeader } from "@pi-desktop/ui/components/dialog";
import { BranchOptions } from "./branch-options";

export function SessionTreeDialog({
  thread,
  fork = false,
  initialEntryId,
  onClose,
  onDraft,
}: {
  thread: Pick<Thread, "id" | "title">;
  fork?: boolean;
  initialEntryId?: string;
  onClose(): void;
  onDraft(draft: string): void;
}) {
  const { t } = useLingui();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[min(520px,calc(100dvw-32px))]">
        <DialogBody className="max-h-[75dvh] min-h-0">
          <DialogHeader title={fork ? t`Branch from a previous message` : t`Session tree`} description={thread.title} />
          <DialogCloseButton />
          <BranchOptions
            threadId={thread.id}
            fork={fork}
            initialEntryId={initialEntryId}
            onClose={onClose}
            onDraft={onDraft}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
