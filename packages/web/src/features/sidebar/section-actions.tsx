import { useLingui } from "@lingui/react/macro";
import { IconButton, type IconButtonProps } from "@pi-desktop/ui/components/icon-button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { AddProjectIcon, NewChatIcon, SectionOptionsIcon } from "@/components/icons";
import { useProjects } from "../projects/queries";
import { useWorkspaceStore } from "../workspace/store";

const actionsVisibility =
  "shrink-0 flex items-center gap-1 pointer-events-none w-0 overflow-hidden opacity-0 group-focus-within/nav-section-title:pointer-events-auto group-focus-within/nav-section-title:w-auto group-focus-within/nav-section-title:overflow-visible group-focus-within/nav-section-title:opacity-100 group-hover/nav-section-title:pointer-events-auto group-hover/nav-section-title:w-auto group-hover/nav-section-title:overflow-visible group-hover/nav-section-title:opacity-100 has-[[data-state=open]]:pointer-events-auto has-[[data-state=open]]:w-auto has-[[data-state=open]]:overflow-visible has-[[data-state=open]]:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:w-auto [@media(hover:none)]:overflow-visible [@media(hover:none)]:opacity-100";

function ActionButton({
  label,
  children,
  ...props
}: Omit<IconButtonProps, "aria-label"> & { label: string }) {
  return (
    <IconButton variant="transparent" size="xs" aria-label={label} {...props}>
      {children}
    </IconButton>
  );
}

function ProjectOptions() {
  const { t } = useLingui();
  const { data: projects = [] } = useProjects();
  const setProjectsExpanded = useWorkspaceStore((state) => state.setProjectsExpanded);
  const ids = projects.map((project) => project.id);
  return (
    <MenuContent align="start">
      <MenuItem onSelect={() => setProjectsExpanded(ids, true)}>{t`Expand all projects`}</MenuItem>
      <MenuItem onSelect={() => setProjectsExpanded(ids, false)}>{t`Collapse all projects`}</MenuItem>
    </MenuContent>
  );
}

function ChatOptions() {
  const { t } = useLingui();
  const showAll = useWorkspaceStore((state) => state.showAllRecent);
  const set = useWorkspaceStore((state) => state.set);
  return (
    <MenuContent align="start">
      <MenuItem onSelect={() => set({ showAllRecent: !showAll })}>
        {showAll ? t`Show recent chats only` : t`Show all chats`}
      </MenuItem>
    </MenuContent>
  );
}

export function SectionActions({ optionsLabel, kind }: { optionsLabel: string; kind: "project" | "chat" }) {
  const { t } = useLingui();
  const set = useWorkspaceStore((state) => state.set);
  const startNewChat = useWorkspaceStore((state) => state.startNewChat);
  return (
    <div className="flex shrink-0 items-center gap-1">
      <div className={actionsVisibility}>
        <div className="flex items-center gap-1">
          <Menu>
            <MenuTrigger asChild>
              <ActionButton label={optionsLabel}>
                <SectionOptionsIcon />
              </ActionButton>
            </MenuTrigger>
            {kind === "project" ? <ProjectOptions /> : <ChatOptions />}
          </Menu>
          {kind === "project" ? (
            <ActionButton label={t`Add new project`} onClick={() => set({ createProjectOpen: true })}>
              <AddProjectIcon />
            </ActionButton>
          ) : (
            <ActionButton label={t`New chat`} onClick={() => startNewChat(null)}>
              <span aria-hidden="true" className="relative inline-flex shrink-0 icon-xs">
                <span className="absolute inset-0 size-full">
                  <NewChatIcon />
                </span>
              </span>
            </ActionButton>
          )}
        </div>
      </div>
    </div>
  );
}
