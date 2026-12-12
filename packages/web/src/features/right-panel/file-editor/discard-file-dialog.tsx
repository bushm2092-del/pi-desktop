import { useLingui } from "@lingui/react/macro";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@pi-desktop/ui/components/dialog";
import { Button } from "@pi-desktop/ui/components/button";

export function DiscardFileDialog({
  file,
  onCancel,
  onDiscard,
}: {
  file: string | null;
  onCancel(): void;
  onDiscard(): void;
}) {
  const { t } = useLingui();
  return (
    <Dialog
      open={file !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent className="w-[min(22rem,calc(100%-2rem))] space-y-3 p-5">
        <DialogTitle className="text-base font-semibold">{t`Discard unsaved changes?`}</DialogTitle>
        <DialogDescription className="break-words text-sm text-tertiary">
          {t`Your edits to ${file ?? ""} will be lost.`}
        </DialogDescription>
        <div className="flex justify-end gap-2">
          <Button autoFocus onClick={onCancel}>{t`Cancel`}</Button>
          <Button variant="solid" color="danger" onClick={onDiscard}>{t`Discard changes`}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
