import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Thread } from "@pi-desktop/protocol";
import { Dialog } from "@pi-desktop/ui/components/dialog";
import { Select } from "@pi-desktop/ui/components/select";
import { useProjects } from "../projects/queries";
import { useRpc } from "../rpc/rpc-provider";
import { threadsKey } from "./queries";
import { ThreadFormDialog, threadFormControlClass } from "./thread-form-dialog";

const withoutProject = "without-project";

export function MoveThreadDialog({ thread, onClose }: { thread: Thread; onClose(): void }) {
  const { t } = useLingui();
  const { data: projects = [] } = useProjects();
  const [projectId, setProject] = useState(thread.projectId);
  const rpc = useRpc();
  const cache = useQueryClient();
  const move = useMutation({
    mutationFn: () => rpc.request("threads.move", { threadId: thread.id, projectId }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: threadsKey });
      onClose();
    },
  });
  const canMove = !move.isPending && projectId !== thread.projectId;

  return (
    <Dialog open onOpenChange={(open) => !open && !move.isPending && onClose()}>
      <ThreadFormDialog
        title={t`Move chat`}
        description={t`Move this chat to a different project in the sidebar. Its working directory stays the same.`}
        submitLabel={t`Move`}
        submitDisabled={!canMove}
        closeDisabled={move.isPending}
        error={move.error ? errorMessage(move.error) : undefined}
        onSubmit={(event) => {
          event.preventDefault();
          if (canMove) move.mutate();
        }}
      >
        <Select
          autoFocus
          aria-label={t`Destination project`}
          className={threadFormControlClass}
          disabled={move.isPending}
          value={projectId ?? withoutProject}
          onValueChange={(value) => setProject(value === withoutProject ? null : value)}
          options={[
            { value: withoutProject, label: t`Without a project` },
            ...projects.map(({ id, name }) => ({ value: id, label: name })),
          ]}
        />
      </ThreadFormDialog>
    </Dialog>
  );
}
