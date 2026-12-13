import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import {
  boardColumnSchema,
  type ReviewConfig,
  type BoardColumn,
  type Project,
  type TaskDefaults,
} from "@pi-desktop/protocol";
import { Dialog, DialogContent, DialogTitle, DialogCloseButton } from "@pi-desktop/ui/components/dialog";
import { Select } from "@pi-desktop/ui/components/select";
import { boardDraftKey } from "../workspace/store";
import { Composer } from "../composer/composer";
import { useNewThread } from "../home/use-new-thread";
import { ReviewFields } from "./review-fields";
import { columns, useColumns } from "./columns";

export function NewTaskDialog({
  initial,
  remember,
  projects,
  onClose,
  onCreated,
}: {
  initial: TaskDefaults;
  remember: (defaults: TaskDefaults) => void;
  projects: Project[];
  onClose: () => void;
  onCreated: (project: string | null, column: BoardColumn) => void;
}) {
  const { t } = useLingui();
  const labels = useColumns();
  const [projectId, setProject] = useState(initial.projectId);
  const [column, setColumn] = useState(initial.column);
  const [review, setReview] = useState<ReviewConfig>(initial.review);
  function saveOptions() {
    const { mode, model } = review;
    remember({ projectId, column, review: { mode, model } });
  }
  const { submit, pending } = useNewThread(
    projectId,
    () => {
      saveOptions();
      onCreated(projectId, column);
    },
    column,
    review,
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (open || pending) return;
        if (
          projectId !== initial.projectId ||
          column !== initial.column ||
          review.mode !== initial.review.mode ||
          review.model !== initial.review.model
        )
          saveOptions();
        onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          const editor = (event.target as HTMLElement).querySelector<HTMLElement>(".cm-content");
          if (editor) {
            event.preventDefault();
            editor.focus();
          }
        }}
        className="max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto"
      >
        <div className="flex flex-col gap-4 p-5">
          <DialogTitle className="text-lg font-semibold">{t`New task`}</DialogTitle>
          <DialogCloseButton disabled={pending} aria-label={t`Close`} />
          <div className="grid grid-cols-2 gap-2">
            <Select
              disabled={pending}
              aria-label={t`Project`}
              value={projectId ?? "none"}
              options={[
                { value: "none", label: t`Without a project` },
                ...projects.map((p) => ({ value: p.id, label: p.name })),
              ]}
              onValueChange={(id) => setProject(id === "none" ? null : id)}
            />
            <Select
              disabled={pending}
              aria-label={t`Task status`}
              value={column}
              options={columns.map((value) => ({ value, label: labels[value].label }))}
              onValueChange={(id) => setColumn(boardColumnSchema.parse(id))}
            />
          </div>
          <ReviewFields value={review} onChange={setReview} disabled={pending} />
          <Composer
            draftKey={boardDraftKey(projectId)}
            projectId={projectId}
            placeholder={t`Describe the task…`}
            onSubmit={submit}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
