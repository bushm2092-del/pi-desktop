import { useLingui } from "@lingui/react/macro";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { SettingsButton } from "../settings/settings-button";
import { useWorkspaceStore, type SectionKey } from "../workspace/store";
import { ActivitySidebar } from "./activity/activity-sidebar";
import { ACTIVITY_PAGE_SIZE } from "./activity/groups";
import { useSidebarActivity } from "./activity/store";
import { ProjectRow } from "./project-section";
import { SectionActions } from "./section-actions";
import { SectionTitle } from "./section-title";
import { SidebarHeader } from "./sidebar-header";
import { MobileSidebarFooter } from "./mobile-sidebar-footer";
import { ThreadRows } from "./thread-rows";
import { useSidebarModel } from "./use-sidebar-model";
import styles from "./sidebar.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";

const navList = "group/nav-list flex flex-col gap-nav-row-gap pt-1";

/** 最近聊天默认显示的条数。 */
const RECENT_LIMIT = 8;

function NavSection({
  sectionKey,
  title,
  wrapperClassName,
  actions,
  empty,
  emptyText,
  children,
}: {
  sectionKey: SectionKey;
  title: string;
  wrapperClassName?: string;
  actions?: ReactNode;
  /** 区域内没有内容时是否整个隐藏。 */
  empty?: boolean;
  /** 有值时显示为空状态占位文案，替代 children。 */
  emptyText?: string;
  children: ReactNode;
}) {
  const collapsed = useWorkspaceStore((state) => state.collapsedSections[sectionKey]);
  const toggleSection = useWorkspaceStore((state) => state.toggleSection);
  if (empty) return null;
  return (
    <div className={wrapperClassName}>
      <section className="relative px-row-x group/nav-section">
        <div className="group/nav-section flex flex-col">
          <SectionTitle
            title={title}
            expanded={!collapsed}
            onToggle={() => toggleSection(sectionKey)}
            actions={actions}
          />
          {collapsed ? null : (
            <div className={navList}>
              <div className="flex flex-col" role="list">
                {emptyText ? (
                  <div className="px-(--padding-row-cell-x,var(--padding-row-x)) py-1.5 text-sm text-tertiary">
                    {emptyText}
                  </div>
                ) : (
                  children
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function SidebarPanel({ compact }: { compact: boolean }) {
  const { t } = useLingui();
  const model = useSidebarModel();
  const focused = useSidebarActivity((state) => state.focused);
  const mode = focused ? "activity" : "sections";
  const scroll = useRef<HTMLDivElement>(null);
  const positions = useRef({ activity: 0, sections: 0 });
  const [scrolled, setScrolled] = useState(false);
  const [activityLimit, setActivityLimit] = useState(ACTIVITY_PAGE_SIZE);
  const showAllRecent = useWorkspaceStore((state) => state.showAllRecent);
  const recent = showAllRecent ? model.recentThreads : model.recentThreads.slice(0, RECENT_LIMIT);
  const loadMoreActivity = () => setActivityLimit(activityLimit + ACTIVITY_PAGE_SIZE);

  useLayoutEffect(() => {
    const list = scroll.current;
    if (!list) return;
    list.scrollTop = positions.current[mode];
    setScrolled(list.scrollTop > 0);
  }, [mode]);

  return (
    <div
      id="app-shell-sidebar"
      data-sidebar-navigation-root="true"
      className={cn(
        styles.conversationSidebar,
        "relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden sidebar-navigation bg-(--app-shell-sidebar-docked-background) rounded-s-[var(--app-shell-window-radius,var(--radius-xl-base))] not-windows:rounded-none not-windows:[clip-path:inset(0_calc(-1*var(--radius-xl-base))_0_0_round_var(--radius-xl-base))] not-windows:rtl:[clip-path:inset(0_0_0_calc(-1*var(--radius-xl-base))_round_var(--radius-xl-base))]",
      )}
      style={{
        "--sidebar-footer-height": "0px",
        "--sidebar-scroll-header-fade-distance": "0px",
        "--sidebar-scroll-header-fade-start": "0px",
        "--sidebar-scroll-header-spacing": "0px",
      }}
    >
      <div
        data-slate-sidebar-content="true"
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden sidebar-navigation"
      >
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="contents">
            <nav className={styles.navigation} aria-label={t`Chat navigation`}>
              <SidebarHeader compact={compact} scrolled={scrolled} />
              <div className="relative mb-[var(--sidebar-footer-height)] flex min-h-0 flex-1 flex-col [--sidebar-drag-row-pointer-events:auto]">
                <div
                  id="sidebar-thread-list"
                  data-app-action-sidebar-scroll=""
                  ref={scroll}
                  onScroll={({ currentTarget: { scrollTop, scrollHeight, clientHeight } }) => {
                    positions.current[mode] = scrollTop;
                    setScrolled(scrollTop > 0);
                    if (
                      focused &&
                      activityLimit < model.threads.length &&
                      scrollHeight - scrollTop - clientHeight < 96
                    ) {
                      loadMoreActivity();
                    }
                  }}
                  className={cn(
                    styles.headerFadeMask,
                    styles.withoutFooterFade,
                    "relative isolate flex min-h-0 flex-1 flex-col gap-(--sidebar-section-gap) overflow-x-hidden overflow-y-auto scroll-pb-[var(--padding-row-x)] pb-row-x [--radius-token-row:10px] [contain:layout_paint]",
                    compact && "pt-(--sidebar-scroll-content-top-padding)",
                  )}
                >
                  {focused ? (
                    <ActivitySidebar
                      threads={model.threads}
                      projects={model.projects}
                      limit={activityLimit}
                      onLoadMore={loadMoreActivity}
                      pending={model.threadQuery.isPending}
                      error={model.threadQuery.error}
                      retry={() => void model.threadQuery.refetch()}
                    />
                  ) : (
                    <div className="contents">
                      <NavSection
                        sectionKey="pinned"
                        title={t`Pin`}
                        wrapperClassName="-mb-(--sidebar-section-gap) pb-(--sidebar-section-gap)"
                        empty={model.pinnedProjects.length === 0 && model.pinnedThreads.length === 0}
                      >
                        <ThreadRows threads={model.pinnedThreads} childrenByParent={model.childrenByParent} />
                        {model.pinnedProjects.map((project) => (
                          <ProjectRow
                            key={project.id}
                            project={project}
                            threads={model.byProject.get(project.id) ?? []}
                            childrenByParent={model.childrenByParent}
                          />
                        ))}
                      </NavSection>
                      <NavSection
                        sectionKey="projects"
                        title={t`Project`}
                        actions={<SectionActions optionsLabel={t`Project sidebar options`} kind="project" />}
                        emptyText={model.projectGroups.length === 0 ? t`No projects yet` : undefined}
                      >
                        {model.projectGroups.map((group) => (
                          <div key={group.partition ?? "default"} role="listitem">
                            {group.partition ? (
                              <div className="px-(--padding-row-cell-x,var(--padding-row-x)) pt-2 pb-1 text-xs text-tertiary">
                                {group.partition}
                              </div>
                            ) : null}
                            <div className="flex flex-col" role="list">
                              {group.projects.map((project) => (
                                <ProjectRow
                                  key={project.id}
                                  project={project}
                                  threads={model.byProject.get(project.id) ?? []}
                                  childrenByParent={model.childrenByParent}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </NavSection>
                      <NavSection
                        sectionKey="recent"
                        title={t`Recent`}
                        wrapperClassName="-mb-4 pb-4"
                        actions={<SectionActions optionsLabel={t`Chat sidebar options`} kind="chat" />}
                        emptyText={recent.length === 0 ? t`No chats yet` : undefined}
                      >
                        <ThreadRows threads={recent} childrenByParent={model.childrenByParent} />
                      </NavSection>
                    </div>
                  )}
                </div>
              </div>
              {compact ? (
                <MobileSidebarFooter />
              ) : (
                <div className="shrink-0 border-t-hairline border-default px-row-x py-1">
                  <SettingsButton labelled />
                </div>
              )}
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}
