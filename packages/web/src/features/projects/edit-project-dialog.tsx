import { useLingui } from "@lingui/react/macro";
import { useState, type FormEvent } from "react";
import { Button } from "@pi-desktop/ui/components/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@pi-desktop/ui/components/dialog";
import { Input } from "@pi-desktop/ui/components/input";
import { ListField, ListFieldItem } from "@pi-desktop/ui/components/list-field";
import type { Project } from "@pi-desktop/protocol";
import { FolderIcon } from "@/components/icons";
import { useWorkspaceStore } from "../workspace/store";
import { useProjects, useUpdateProject } from "./queries";

const folderIcon = <FolderIcon />;

function EditProjectForm({ project, onDone }: { project: Project; onDone: () => void }) {
  const { t } = useLingui();
  const set = useWorkspaceStore((state) => state.set);
  const [name, setName] = useState(project.name);
  const [partition, setPartition] = useState(project.partition ?? "");
  const update = useUpdateProject();
  const trimmed = name.trim();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!trimmed) return;
    update.mutate(
      { id: project.id, name: trimmed, partition: partition.trim() || null },
      { onSuccess: onDone },
    );
  }

  return (
    <form onSubmit={submit}>
      <DialogBody>
        <DialogHeader title={t`Edit project`} />
        <Input
          autoFocus
          size="lg"
          startSlot={<span className="flex shrink-0 text-secondary">{folderIcon}</span>}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-label={t`Project name`}
        />
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-default">{t`Source folder`}</span>
          <ListField>
            <ListFieldItem icon={folderIcon} title={project.path}>
              {project.path}
            </ListFieldItem>
          </ListField>
        </div>
        <label className="flex flex-col gap-2 text-sm font-medium text-default">
          {t`Section`}
          <Input
            size="lg"
            value={partition}
            onChange={(event) => setPartition(event.target.value)}
            placeholder={t`No section`}
          />
        </label>
        <DialogFooter
          className="pt-3"
          start={
            <Button
              variant="soft"
              color="danger"
              onClick={() => set({ editingProjectId: null, removingProjectId: project.id })}
            >
              {t`Remove local project`}
            </Button>
          }
        >
          <DialogClose asChild>
            <Button>{t`Cancel`}</Button>
          </DialogClose>
          <Button type="submit" variant="solid" color="primary" disabled={!trimmed || update.isPending}>
            {t`Save`}
          </Button>
        </DialogFooter>
      </DialogBody>
    </form>
  );
}

export function EditProjectDialog() {
  const id = useWorkspaceStore((state) => state.editingProjectId);
  const set = useWorkspaceStore((state) => state.set);
  const { data: projects = [] } = useProjects();
  const project = projects.find((item) => item.id === id);
  return (
    <Dialog open={Boolean(project)} onOpenChange={(open) => !open && set({ editingProjectId: null })}>
      <DialogContent className="w-[min(440px,calc(100vw-32px))]">
        <DialogCloseButton />
        {project ? (
          <EditProjectForm project={project} onDone={() => set({ editingProjectId: null })} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
