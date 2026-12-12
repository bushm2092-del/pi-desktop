import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import type { Thread } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pi-desktop/ui/components/dialog";
import { useDeleteThread } from "./use-delete-thread";

/** 永久删除已归档聊天前的二次确认。 */
export function DeleteChatDialog({ thread, onClose }: { thread: Thread | null; onClose: () => void }) {
  const { t } = useLingui();
  const remove = useDeleteThread();
  return (
    <Dialog open={Boolean(thread)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[min(440px,calc(100vw-32px))]">
        <div className="flex flex-col gap-3 p-6">
          <DialogTitle className="text-xl font-semibold text-emphasis">{t`Delete chat`}</DialogTitle>
          <DialogDescription className="text-sm text-secondary">
            {t`“${thread?.title}” and its Pi session file will be permanently deleted. This cannot be undone.`}
          </DialogDescription>
          {remove.error ? (
            <Alert variant="danger">
              {errorMessage(remove.error)}
            </Alert>
          ) : null}
          <div className="flex justify-end gap-2 pt-3">
            <DialogClose asChild>
              <Button>{t`Cancel`}</Button>
            </DialogClose>
            <Button
              variant="solid"
              color="danger"
              disabled={remove.isPending}
              onClick={() => thread && remove.mutate(thread.id, { onSuccess: onClose })}
            >
              {t`Delete`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
