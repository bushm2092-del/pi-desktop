import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { MoreIcon } from "@pi-desktop/ui/components/icons";
import { MarqueeText } from "@pi-desktop/ui/components/marquee-text";
import { FolderExpandedIcon, FolderIcon, ProjectNewChatIcon } from "@/components/icons";
import type { KeyboardEvent, ReactNode } from "react";
import { Menu, MenuTrigger } from "@pi-desktop/ui/components/menu";
import type { Project } from "@pi-desktop/protocol";
import { useDragReorder } from "@pi-desktop/ui/lib/use-drag-reorder";
import { ProjectActionsMenu } from "../projects/project-actions-menu";
import { useProjectOrder } from "../projects/queries";
import styles from "./sidebar.module.css";

export function ProjectItem({
  project,
  open,
  current,
  onToggle,
  onNewChat,
  children,
}: {
  project: Project;
  open: boolean;
  current?: boolean;
  onToggle: () => void;
  onNewChat: () => void;
  children?: ReactNode;
}) {
  const { t } = useLingui();
  const label = project.name;
  const reorder = useProjectOrder();
  const drag = useDragReorder({
    type: "project",
    id: project.id,
    onReorder: (sourceId, destinationId, position) =>
      reorder.mutate({ sourceId, destinationId, position }),
  });
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onToggle();
    }
  };
  return (
    <div className="group/cwd relative flex flex-col" role="listitem" aria-label={label}>
      <div className="pointer-events-none absolute top-[var(--height-token-row)] bottom-0 left-0 z-10 w-8"></div>
      <div className="contents">
        <div role="presentation" className={styles.region}>
          <div className="min-w-0">
            <div
              {...drag}
              aria-expanded={open}
              aria-current={current ? "page" : undefined}
              className={`${drag.className} group relative cursor-interaction text-sm hover:bg-secondary-ghost-hover h-[var(--height-token-row)] sidebar-item text-default focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring has-[[aria-haspopup=menu][aria-expanded=true]]:bg-secondary-ghost-hover aria-[current=page]:bg-secondary-ghost-hover sidebar-row-focus group/folder-row flex items-center justify-between overflow-hidden [--color-pi-icon:currentColor] [contain-intrinsic-block-size:auto_var(--height-token-row)] [content-visibility:auto]${current ? " [--color-text:var(--color-text-emphasis)]" : ""}`}
              role="button"
              tabIndex={0}
              onClick={onToggle}
              onKeyDown={onKeyDown}
            >
              <div className="flex min-w-0 flex-1 items-center">
                <div className="flex shrink-0 items-center ps-1 pe-1">
                  <span
                    className="relative -mx-[3px] flex icon-leading-slot w-[var(--height-token-row)] shrink-0 items-center justify-center h-[var(--height-token-row)]"
                    role="presentation"
                  >
                    <span className="flex size-full items-center justify-center">
                      {open ? <FolderExpandedIcon /> : <FolderIcon />}
                    </span>
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap rounded-md py-1 pe-0 text-start text-base">
                  <span className="flex min-w-0 flex-1 items-center gap-0.5">
                    <MarqueeText scrollOnHover={false} title={label}>
                      {label}
                    </MarqueeText>
                  </span>
                  <span className="me-2 flex min-w-5 shrink-0 items-center justify-center empty:hidden"></span>
                </div>
              </div>
              <div className="max-w-[50%] min-w-0 w-[var(--sidebar-row-menu-width,0px)] opacity-[var(--sidebar-row-action-opacity,0)] [overflow:var(--sidebar-row-menu-overflow,hidden)] group-focus-visible/folder-row:w-auto group-focus-visible/folder-row:overflow-visible group-focus-visible/folder-row:opacity-100 group-hover/folder-row:w-auto group-hover/folder-row:overflow-visible group-hover/folder-row:opacity-100 focus-within:w-auto focus-within:overflow-visible focus-within:opacity-100 has-[[data-state=open]]:w-auto has-[[data-state=open]]:overflow-visible has-[[data-state=open]]:opacity-100 [@media(hover:none)]:w-auto [@media(hover:none)]:overflow-visible [@media(hover:none)]:opacity-100">
                <div role="presentation" className="flex items-center gap-1.5 opacity-100 pe-2">
                  <div className="flex items-center w-[var(--sidebar-row-menu-width,0px)] opacity-[var(--sidebar-row-action-opacity,0)] [overflow:var(--sidebar-row-menu-overflow,hidden)] group-focus-visible/folder-row:w-auto group-focus-visible/folder-row:overflow-visible group-focus-visible/folder-row:opacity-100 group-hover/folder-row:w-auto group-hover/folder-row:overflow-visible group-hover/folder-row:opacity-100 focus-within:w-auto focus-within:overflow-visible focus-within:opacity-100 has-[[data-state=open]]:w-auto has-[[data-state=open]]:overflow-visible has-[[data-state=open]]:opacity-100 [@media(hover:none)]:w-auto [@media(hover:none)]:overflow-visible [@media(hover:none)]:opacity-100">
                    <Menu>
                      <MenuTrigger asChild>
                        <IconButton
                          variant="transparent"
                          size="2xs"
                          radius="full"
                          aria-label={t`Project actions for ${label}`}
                          onClick={(event) => event.stopPropagation()}
                          onKeyDown={(event) => event.stopPropagation()}
                        >
                          <MoreIcon />
                        </IconButton>
                      </MenuTrigger>
                      <ProjectActionsMenu project={project} />
                    </Menu>
                  </div>
                  <div className="grid h-5 max-w-48 min-w-5 shrink grid-cols-1 items-center group-hover/folder-row:w-5 [@media(hover:hover)]:group-focus-visible/folder-row:w-5 [@media(hover:none)]:flex [@media(hover:none)]:w-auto w-[var(--sidebar-row-action-width,auto)]">
                    <span
                      className="col-start-1 row-start-1 inline-flex justify-self-end [@media(hover:none)]:shrink-0 opacity-[var(--sidebar-row-action-opacity,0)] group-focus-visible/folder-row:opacity-100 group-hover/folder-row:opacity-100 [@media(hover:none)]:opacity-100"
                      data-state="closed"
                    >
                      <IconButton
                        variant="transparent"
                        size="2xs"
                        radius="full"
                        aria-label={t`Start a new chat in ${label}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          onNewChat();
                        }}
                      >
                        <ProjectNewChatIcon />
                      </IconButton>
                    </span>
                  </div>
                </div>
              </div>
              <button type="button" aria-hidden="true" tabIndex={-1} className="sr-only"></button>
            </div>
          </div>
        </div>
      </div>
      {open ? (
        <div className="contents" aria-hidden="false">
          <div className="overflow-hidden">
            <div className="pt-px pb-2">
              <div>
                <div className="isolate flex flex-col [contain:layout]">
                  <div className="flex flex-col" role="list">
                    {children}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
