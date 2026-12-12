import { ArchiveIcon, FolderExpandedIcon, PinIcon } from "@/components/icons";
import { SidebarActionMenuContent, SidebarActionMenuSubContent } from "@/components/sidebar-action-menu";
import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { Check, ListTree, PinOff, Settings2 } from "lucide-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Project } from "@pi-desktop/protocol";
import { CloseIcon } from "@pi-desktop/ui/components/icons";
import { MenuItem, MenuLabel, MenuSeparator, MenuSub, MenuSubTrigger } from "@pi-desktop/ui/components/menu";
import { threadsKey, useThreads } from "../threads/queries";
import { useConnectionCapabilities, useRpc } from "../rpc/rpc-provider";
import { useRightPanelStore } from "../right-panel/store";
import { useWorkspaceStore } from "../workspace/store";
import { usePartitions, useRevealProject, useUpdateProject } from "./queries";

const iconProps = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;
const selectedMark = <Check size={16} strokeWidth={2} aria-hidden="true" />;

/** 项目行“更多”菜单：置顶、编辑、分区、在 Finder 显示、归档聊天、移除项目。 */
export function ProjectActionsMenu({ project }: { project: Project }) {
  const { t } = useLingui();
  const set = useWorkspaceStore((state) => state.set);
  const { data: partitions = [] } = usePartitions();
  const { data: threads = [] } = useThreads();
  const updateProject = useUpdateProject();
  const rpc = useRpc();
  const cache = useQueryClient();
  const archive = useMutation({
    mutationFn: (ids: string[]) => rpc.request("threads.archiveMany", { ids }),
    onSuccess: () => cache.invalidateQueries({ queryKey: threadsKey }),
  });
  const reveal = useRevealProject();
  const { data: capabilities } = useConnectionCapabilities();

  const activeThreads = threads.filter((thread) => thread.projectId === project.id && !thread.archived);

  return (
    <SidebarActionMenuContent>
      <MenuItem
        icon={project.pinned ? <PinOff {...iconProps} /> : <PinIcon />}
        onSelect={() => updateProject.mutate({ id: project.id, pinned: !project.pinned })}
      >
        {project.pinned ? t`Unpin` : t`Pin`}
      </MenuItem>
      <MenuItem icon={<Settings2 {...iconProps} />} onSelect={() => set({ editingProjectId: project.id })}>
        {t`Edit`}
      </MenuItem>
      <MenuSub>
        <MenuSubTrigger icon={<ListTree {...iconProps} />}>{t`Section`}</MenuSubTrigger>
        <SidebarActionMenuSubContent>
          <MenuItem
            trailing={project.partition === null ? selectedMark : undefined}
            onSelect={() => updateProject.mutate({ id: project.id, partition: null })}
          >
            {t`No section`}
          </MenuItem>
          {partitions.map((name) => (
            <MenuItem
              key={name}
              trailing={project.partition === name ? selectedMark : undefined}
              onSelect={() => updateProject.mutate({ id: project.id, partition: name })}
            >
              {name}
            </MenuItem>
          ))}
        </SidebarActionMenuSubContent>
      </MenuSub>
      <MenuItem
        icon={<FolderExpandedIcon />}
        onSelect={() => useRightPanelStore.getState().openFiles({ projectId: project.id })}
      >
        {t`Open file sidebar`}
      </MenuItem>
      {capabilities?.nativeFolders ? (
        <MenuItem icon={<FolderExpandedIcon />} onSelect={() => reveal.mutate(project.id)}>
          {t`Show in Finder`}
        </MenuItem>
      ) : null}
      <MenuSeparator />
      <MenuItem
        icon={<ArchiveIcon />}
        disabled={activeThreads.length === 0 || archive.isPending}
        onSelect={(event) => {
          event.preventDefault();
          archive.mutate(activeThreads.map(({ id }) => id));
        }}
      >
        {t`Archive chat`}
      </MenuItem>
      {archive.error ? <MenuLabel role="alert">{errorMessage(archive.error)}</MenuLabel> : null}
      <MenuItem icon={<CloseIcon />} onSelect={() => set({ removingProjectId: project.id })}>
        {t`Remove project`}
      </MenuItem>
    </SidebarActionMenuContent>
  );
}
