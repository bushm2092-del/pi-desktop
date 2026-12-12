import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { Button } from "../button/button";
import { PopoverContent } from "../popover/popover";

export function AnnotationNote({ initialNote, onSave, onCancel, onDelete }: {
  initialNote: string;
  onSave: (note: string) => void;
  onCancel: () => void;
  onDelete?: () => void;
}) {
  const { t } = useLingui();
  const label = t`Annotation note`;
  const [note, setNote] = useState(initialNote);
  return (
    <PopoverContent aria-label={label} align="start" sideOffset={8} collisionPadding={8}>
      <form className="grid gap-2 p-1" onSubmit={(event) => {
        event.preventDefault();
        if (note.trim()) onSave(note.trim());
      }}>
        <textarea autoFocus maxLength={2000} value={note} aria-label={label} placeholder={label}
          className="min-h-16 w-full resize-y rounded-md border border-default px-2 py-1.5 text-sm focus-visible:ring-2 focus-visible:ring-ring"
          onChange={(event) => setNote(event.target.value)} />
        <div className="flex flex-wrap justify-end gap-1">
          {onDelete && <Button type="button" size="xs" variant="ghost" color="danger" onClick={onDelete}>
            {t`Delete annotation`}
          </Button>}
          <Button type="button" size="xs" variant="ghost" onClick={onCancel}>{t`Cancel`}</Button>
          <Button type="submit" size="xs" disabled={!note.trim()}>{t`Save annotation`}</Button>
        </div>
      </form>
    </PopoverContent>
  );
}
