import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import type { MethodResult, OpenApplicationId } from "@pi-desktop/protocol";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ProjectFilesScope } from "../../files/project-file-search";
import { useRpc } from "../../rpc/rpc-provider";
import { FilesGlyph } from "./dsh/file-icons";
import css from "./open-in-app-button.module.css";
import { applicationsKey, OpenApplicationIcon, useOpenApplicationName, useOpenFileApplications } from "./open-file-applications";

const launchKey = ["open-in-application"] as const;

export function OpenInAppButton({
  path,
  scope: { projectId, threadId },
  active,
}: {
  path?: string;
  scope: ProjectFilesScope;
  active: boolean;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const { localDesktop, catalog } = useOpenFileApplications(active && Boolean(path));
  const nameOf = useOpenApplicationName();
  const launch = useMutation({
    mutationKey: launchKey,
    mutationFn: async ({ app, path }: { app?: OpenApplicationId; path: string }) => {
      if (app) await rpc.request("files.openIn", { projectId, threadId, path, app });
      else await rpc.request("files.reveal", { projectId, threadId, path });
    },
    onSuccess: (_result, { app }) => {
      if (app) {
        cache.setQueryData<MethodResult<"files.openTargets">>(applicationsKey, (previous) =>
          previous ? { ...previous, preferred: app } : undefined,
        );
      }
    },
  });
  const launching = useIsMutating({ mutationKey: launchKey }) > 0;

  if (!localDesktop) return null;
  const apps = catalog.data?.apps ?? [];
  const preferred = apps.find(({ id }) => id === catalog.data?.preferred) ?? apps[0];
  const busy = !path || launching || (active && catalog.isPending && catalog.isFetching);
  const name = preferred && nameOf(preferred);
  const primaryLabel = name ? t`Open in ${name}` : t`Show in file manager`;
  const openWith = t`Open with`;
  const open = (app?: OpenApplicationId) => {
    if (path) launch.mutate({ app, path });
  };

  return (
    <div className={css.root}>
      <div className={css.split}>
        <button
          type="button"
          aria-label={primaryLabel}
          title={primaryLabel}
          disabled={busy}
          onClick={() => open(preferred?.id)}
        >
          <OpenApplicationIcon app={preferred} />
        </button>
        {apps.length > 1 && (
          <Menu
            onOpenChange={(open) => {
              if (open && catalog.isStale) void catalog.refetch();
            }}
          >
            <MenuTrigger asChild>
              <button
                type="button"
                className={css.chevron}
                aria-label={openWith}
                title={openWith}
                disabled={busy}
              >
                <FilesGlyph name="chevron-down-outline" />
              </button>
            </MenuTrigger>
            <MenuContent align="end" className="min-w-40 [--app-menu-item-height:calc(var(--spacing)*7)]">
              {apps.map((app) => {
                const label = nameOf(app);
                return (
                  <MenuItem key={app.id} icon={<OpenApplicationIcon app={app} />} onSelect={() => open(app.id)}>
                    {app.id === preferred?.id ? t`${label} (default)` : label}
                  </MenuItem>
                );
              })}
            </MenuContent>
          </Menu>
        )}
      </div>
      {launch.error && launch.variables?.path === path && (
        <p role="alert" className={css.error}>
          {errorMessage(launch.error)}
        </p>
      )}
    </div>
  );
}
