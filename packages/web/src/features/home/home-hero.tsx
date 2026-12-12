import { Trans } from "@lingui/react/macro";
import { ProjectSelectMenu } from "../projects/project-select-menu";
import { useProjects } from "../projects/queries";
import { useWorkspaceStore } from "../workspace/store";

export function HomeHero() {
  const { data: projects = [] } = useProjects();
  const projectId = useWorkspaceStore((state) => state.draftProjectId);
  const project = projects.find((item) => item.id === projectId);
  return (
    <div data-home-hero="" className="relative flex items-end justify-center min-h-fit grow basis-0 pb-24">
      <div className="flex w-full justify-center">
        <div className="relative mx-auto flex w-[min(100%,var(--thread-content-max-width))] min-w-0 justify-center px-panel">
          <div className="flex min-h-28 w-full items-end justify-center">
            <div className="flex w-full flex-col items-center gap-6" style={{ opacity: "1" }}>
              <div
                className="heading-xl flex max-w-full min-w-0 items-end justify-center text-center font-normal whitespace-pre-wrap text-default select-none"
                data-feature="game-source"
              >
                <span className="group/title inline-block max-w-full">
                  {project ? (
                    <Trans>
                      What would you like us to build in{" "}
                      <ProjectSelectMenu side="bottom">
                        <button
                          type="button"
                          className="inline-block max-w-full cursor-interaction align-baseline break-words whitespace-normal underline decoration-text-tertiary decoration-dotted decoration-[1px] underline-offset-4 hover:text-secondary"
                        >
                          {project.name}
                        </button>
                      </ProjectSelectMenu>?
                    </Trans>
                  ) : (
                    <Trans>What would you like us to build?</Trans>
                  )}
                </span>
              </div>
            </div>
          </div>
          <div className="absolute inset-x-[var(--composer-suggestion-inline-inset)] top-full mt-8 min-w-0">
            <section className="group/home-suggestions relative flex min-w-0 flex-col select-none"></section>
          </div>
        </div>
      </div>
    </div>
  );
}
