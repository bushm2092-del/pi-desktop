import { useLingui } from "@lingui/react/macro";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUp } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { RpcClient } from "@pi-desktop/client";
import type { ProjectFolder } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { DialogBody, DialogDescription, DialogFooter, DialogTitle } from "@pi-desktop/ui/components/dialog";
import { ChevronRightIcon } from "@pi-desktop/ui/components/icons";
import { ListField, ListFieldAction } from "@pi-desktop/ui/components/list-field";
import { FolderIcon } from "@/components/icons";
import { errorMessage } from "@/i18n/error-message";

export interface SelectedProjectFolder {
  path: string;
  folder?: ProjectFolder;
}

export function BrowseProjectFolders({
  client,
  initialFolder,
  onBack,
  onSelect,
}: {
  client: RpcClient;
  initialFolder?: ProjectFolder;
  onBack: () => void;
  onSelect: (selection: SelectedProjectFolder) => void;
}) {
  const { t } = useLingui();
  const [location, setLocation] = useState<ProjectFolder | null>(initialFolder ?? null);
  const title = useRef<HTMLHeadingElement>(null);
  const pickerId = useId();
  const cache = useQueryClient();
  const directory = useQuery({
    queryKey: ["project-folder-picker", pickerId, location],
    queryFn: async () =>
      location
        ? { kind: "directory" as const, ...(await client.request("folders.list", location)) }
        : { kind: "roots" as const, roots: await client.request("folders.roots", {}) },
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    networkMode: "always",
  });
  const { data, error, isFetching } = directory;
  const current = location && data?.kind === "directory" && !error ? data : null;

  useLayoutEffect(() => {
    title.current?.focus();
  }, [location]);

  useEffect(() => {
    const refresh = () => void cache.invalidateQueries({ queryKey: ["project-folder-picker", pickerId] });
    return client.onReconnect(refresh);
  }, [cache, client, pickerId]);

  function goUp() {
    if (!location) return;
    setLocation(location.segments.length ? { ...location, segments: location.segments.slice(0, -1) } : null);
  }

  const folders = current?.directories ?? [];

  return (
    <DialogBody className="min-h-0">
      <DialogTitle ref={title} tabIndex={-1} className="heading-dialog pe-8 font-semibold text-emphasis outline-none">
        {t`Choose a folder`}
      </DialogTitle>
      <DialogDescription className="sr-only">{t`Browse folders on the selected device`}</DialogDescription>
      {location ? (
        <div className="flex min-w-0 items-center gap-2">
          <Button variant="outline" onClick={goUp}>
            <ArrowUp size={16} aria-hidden="true" />
            {t`Up`}
          </Button>
          {current ? (
            <span className="truncate text-sm text-secondary" title={current.path}>
              {current.path}
            </span>
          ) : null}
        </div>
      ) : null}
      <ListField className="max-h-[min(48dvh,22rem)]" aria-busy={isFetching}>
        {!data && isFetching ? (
          <p role="status" className="p-3 text-sm text-secondary">{t`Loading folders…`}</p>
        ) : error ? (
          <Alert
            variant="danger"
            className="m-2"
            action={
              <Button size="sm" variant="outline" onClick={() => void directory.refetch()}>
                {t`Retry`}
              </Button>
            }
          >
            {errorMessage(error)}
          </Alert>
        ) : data?.kind === "roots" ? (
          data.roots.length ? (
            data.roots.map(({ root, name, path }) => (
              <FolderRow key={root} name={name} path={path} onOpen={() => setLocation({ root, segments: [] })} />
            ))
          ) : (
            <p className="p-3 text-sm text-secondary">{t`No project folders are available on this device. Set projectBrowseRoots in the server config to choose where to browse.`}</p>
          )
        ) : folders.length && location ? (
          folders.map((name) => (
            <FolderRow
              key={name}
              name={name}
              onOpen={() => setLocation({ ...location, segments: [...location.segments, name] })}
            />
          ))
        ) : (
          <p className="p-3 text-sm text-secondary">{t`No subfolders`}</p>
        )}
      </ListField>
      <DialogFooter>
        <Button onClick={onBack}>{t`Back`}</Button>
        <Button
          type="button"
          variant="solid"
          color="primary"
          disabled={!current || isFetching}
          onClick={() => current && onSelect({ path: current.path, folder: location ?? undefined })}
        >
          {t`Select this folder`}
        </Button>
      </DialogFooter>
    </DialogBody>
  );
}

function FolderRow({ name, path, onOpen }: { name: string; path?: string; onOpen: () => void }) {
  return (
    <ListFieldAction icon={<FolderIcon />} onClick={onOpen} className={path ? "h-auto min-h-10 py-1.5" : undefined}>
      <span className="min-w-0 flex-1 text-start">
        <span className="block truncate">{name}</span>
        {path ? <span className="block truncate text-xs text-secondary">{path}</span> : null}
      </span>
      <ChevronRightIcon className="shrink-0 text-tertiary rtl:rotate-180" />
    </ListFieldAction>
  );
}
