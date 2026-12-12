import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { Spinner } from "@pi-desktop/ui/components/spinner";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { FolderIcon, PlusIcon } from "@/components/icons";
import { ThreadTitleLabel } from "../../../threads/thread-title-label";
import { useRightPanelStore } from "../../store";
import { BrowserSpaceCard } from "./browser-space-card";
import { useBrowserSpaces } from "./use-browser-spaces";

export function LiveSpaces({ threadId, headerHost }: { threadId: string | null; headerHost: HTMLElement | null }) {
  const { t } = useLingui();
  const { groups, count, loading, error } = useBrowserSpaces(threadId);
  const { closeBrowserOverview: close, openBrowserSpace, createStandaloneBrowser } = useRightPanelStore.getState();
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (event.target instanceof Element && event.target.closest('[role="menu"], [role="dialog"]')) return;
      event.preventDefault();
      close();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close]);

  const header = (
    <header
      data-app-shell-tab-row=""
      data-browser-overview-header=""
      className={cn(
        "draggable relative flex h-(--app-shell-titlebar-height) w-full shrink-0 items-center justify-center px-3",
        !headerHost && "divider-hairline-block-end",
      )}
    >
      <h2 className="text-sm font-medium text-secondary">
        {plural(count, { one: "# browser space", other: "# browser spaces" })}
      </h2>
    </header>
  );

  return (
    <section aria-label={t`Browser spaces`} className="absolute inset-0 z-10 flex flex-col bg-surface">
      {headerHost ? createPortal(header, headerHost) : header}
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain @container">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-4 @xl:px-6 @4xl:px-8">
          <div className="flex flex-wrap items-center gap-3">
            {loading && <Spinner label={t`Loading`} />}
            {!loading && !error && count === 0 && (
              <p className="text-sm text-secondary">{t`No browser spaces yet`}</p>
            )}
            <Button className="ms-auto shrink-0 gap-2" variant="outline" iconSize="sm" onClick={() => createStandaloneBrowser()}>
              <PlusIcon aria-hidden="true" />
              {t`New browser tab`}
            </Button>
          </div>
          {error && <Alert variant="danger" title={t`Could not load browser space sources`} />}
          {groups.map(({ key, project, knownUnassigned, sessions }) => (
            <section key={key} data-browser-project={project?.id ?? key} className="grid gap-4">
              <h3 className="flex items-center gap-2 border-b-hairline border-default pb-2 text-sm font-semibold text-default">
                <span className="shrink-0 text-tertiary">
                  <FolderIcon aria-hidden="true" />
                </span>
                <span className="truncate">
                  {project?.name ?? (knownUnassigned ? t`No project` : t`Unknown project`)}
                </span>
              </h3>
              <div className="grid grid-cols-1 gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
                {sessions.map(({ id, thread, spaces }) => {
                  const source = thread ? (
                    <ThreadTitleLabel title={thread.title} />
                  ) : id !== null ? (
                    t`Unknown chat`
                  ) : sessions.length > 1 ? (
                    t`No session`
                  ) : null;

                  return (
                    <div key={id ?? "home"} data-browser-session={id ?? "home"} className="contents">
                      {spaces.map((space) => (
                        <BrowserSpaceCard
                          key={space.id}
                          space={space}
                          source={source}
                          onOpen={() => openBrowserSpace(id, space.page.id)}
                        />
                      ))}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}
