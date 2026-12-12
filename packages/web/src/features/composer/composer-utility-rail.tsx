import { useLingui } from "@lingui/react/macro";
import { ComposerButton } from "@pi-desktop/ui/components/composer-button";
import { FolderOffIcon, FolderOpenIcon } from "@/components/icons";
import { useProjects } from "../projects/queries";
import { ProjectSelectMenu } from "../projects/project-select-menu";
import { RemoteLocationMenu } from "../remote/remote-location-menu";
import { useWorkspaceStore } from "../workspace/store";
import composerDropdownStyles from "../../components/composer-dropdown.module.css";
import styles from "./composer-utility-rail.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";

const dropdownLabel = composerDropdownStyles.composerDropdownLabel;

function LabelText({ children, className }: { children: string; className?: string }) {
  return (
    <span className={composerDropdownStyles.composerDropdownLabelText}>
      <span className={cn("min-w-0", composerDropdownStyles.composerDropdownLabelValue, className)}>
        <span
          className={composerDropdownStyles.composerDropdownLabelValueContent}
          data-tooltip-overflow-target="true"
        >
          {children}
        </span>
      </span>
    </span>
  );
}

/** 输入框上方的位置和项目选择条。 */
export function ComposerUtilityRail() {
  const { t } = useLingui();
  const { data: projects = [] } = useProjects();
  const projectId = useWorkspaceStore((state) => state.draftProjectId);
  const set = useWorkspaceStore((state) => state.set);
  const project = projects.find((item) => item.id === projectId);

  return (
    <div
      data-composer-rail=""
      data-composer-rail-placement="above"
      className={cn(
        styles.rail,
        styles.attached,
        "relative flex min-w-0 flex-col empty:contents border-border/80",
      )}
    >
      <div
        data-composer-utility-rail=""
        data-composer-rail-item="present"
        data-composer-rail-placement="above"
        data-composer-rail-contained=""
        className={cn(
          styles.item,
          "relative min-w-0 overflow-clip text-default grid first:rounded-t-2xl select-none px-1.5 bg-background-composer-action-bar",
        )}
        style={{ gridTemplateRows: "1fr", borderTopWidth: "0px", borderBottomWidth: "0px" }}
      >
        <div className="flex min-h-0 min-w-0 flex-col">
          <div className="min-w-0 shrink-0">
            <div
              className={cn(
                styles.composerFooter,
                "flex min-w-0 items-center justify-between gap-2 py-1.5 text-size-chat",
              )}
              data-composer-footer-responsive=""
            >
              <div
                data-composer-utility-bar-scroll-area=""
                className="horizontal-scroll-fade-mask hide-scrollbar -m-0.5 min-w-0 flex-1 overflow-x-auto overflow-y-hidden"
                role="group"
                aria-label={t`Composer toolbar`}
              >
                <div className="flex w-max min-w-full items-center gap-2 p-0.5">
                  <RemoteLocationMenu />
                  <div
                    className={styles.clearableSelectorTrigger}
                    data-clear-selector-available={project ? "" : undefined}
                    data-subtle-hover=""
                  >
                    <ProjectSelectMenu>
                      <ComposerButton
                        className={composerDropdownStyles.composerFooterDropdown}
                        aria-label={project ? t`Switch project: ${project.name}` : t`Choose a project`}
                        data-composer-navigation-target="workspace-project"
                      >
                        <span
                          className={dropdownLabel}
                          data-composer-dropdown-foreground={project ? "primary" : "tertiary"}
                          data-composer-dropdown-presentation="inline"
                        >
                          <span
                            className={composerDropdownStyles.composerDropdownLabelIcon}
                            data-clear-selector-icon="true"
                          >
                            <FolderOpenIcon />
                          </span>
                          <LabelText className={project ? "!max-w-60 text-default" : "!max-w-60"}>
                            {project?.name ?? t`Choose a project`}
                          </LabelText>
                        </span>
                      </ComposerButton>
                    </ProjectSelectMenu>
                    {project ? (
                      <button
                        className={styles.clearableSelectorTriggerClearButton}
                        type="button"
                        tabIndex={-1}
                        aria-label={t`Work outside a project`}
                        data-clear-selector-button="true"
                        onClick={() => set({ draftProjectId: null })}
                      >
                        <FolderOffIcon />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
