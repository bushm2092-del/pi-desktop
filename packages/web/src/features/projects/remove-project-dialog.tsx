import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@pi-desktop/ui/components/dialog";
import { useWorkspaceStore } from "../workspace/store";
import { useProjects, useRemoveProject } from "./queries";

export function RemoveProjectDialog() {
  const { t } = useLingui();
  const id = useWorkspaceStore((state) => state.removingProjectId);
  const set = useWorkspaceStore((state) => state.set);
  const { data: projects = [] } = useProjects();
  const remove = useRemoveProject();
  const project = projects.find((item) => item.id === id);

  return (
    <Dialog open={Boolean(project)} onOpenChange={(open) => !open && set({ removingProjectId: null })}>
      <DialogContent className="w-[min(440px,calc(100vw-32px))]">
        <DialogBody>
          <DialogHeader
            title={t`Remove project`}
            description={t`“${project?.name}” and its chats will be removed from the sidebar. The local folder will be kept.`}
          />
          <DialogFooter className="pt-3">
            <DialogClose asChild>
              <Button>{t`Cancel`}</Button>
            </DialogClose>
            <Button
              variant="solid"
              color="danger"
              disabled={remove.isPending}
              onClick={() =>
                project && remove.mutate(project.id, { onSuccess: () => set({ removingProjectId: null }) })
              }
            >
              {t`Remove`}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
