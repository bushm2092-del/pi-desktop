import { useLingui } from "@lingui/react/macro";
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from "@pi-desktop/ui/components/menu";
import { useWorkspaceStore } from "../workspace/store";
import { useProjects } from "./queries";

const selectedMark = <Check size={16} strokeWidth={2} aria-hidden="true" />;

/** 选择当前运行主机上的项目。 */
export function ProjectSelectMenu({
  children,
  side = "top",
}: {
  children: ReactNode;
  side?: "top" | "bottom";
}) {
  const { t } = useLingui();
  const { data: projects = [] } = useProjects();
  const projectId = useWorkspaceStore((state) => state.draftProjectId);
  const set = useWorkspaceStore((state) => state.set);
  return (
    <Menu>
      <MenuTrigger asChild>{children}</MenuTrigger>
      <MenuContent align="start" side={side} className="max-h-80">
        <MenuLabel>{t`Project`}</MenuLabel>
        {projects.map((item) => (
          <MenuItem
            key={item.id}
            trailing={item.id === projectId ? selectedMark : undefined}
            onSelect={() => set({ draftProjectId: item.id })}
          >
            {item.name}
          </MenuItem>
        ))}
        <MenuItem
          trailing={projectId === null ? selectedMark : undefined}
          onSelect={() => set({ draftProjectId: null })}
        >
          {t`No project`}
        </MenuItem>
        <MenuSeparator />
        <MenuItem onSelect={() => set({ createProjectOpen: true })}>{t`Create new project…`}</MenuItem>
      </MenuContent>
    </Menu>
  );
}
