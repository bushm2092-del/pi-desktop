import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
} from "@pi-desktop/ui/components/dialog";
import { Input } from "@pi-desktop/ui/components/input";
import { FolderIcon } from "@/components/icons";
import { remoteHostKey, useRemoteHosts, type RemoteHost } from "../remote/remote-hosts";
import { workspaceConnection } from "../rpc/workspaces";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { useWorkspaceStore } from "../workspace/store";
import { BrowseProjectFolders, type SelectedProjectFolder } from "./browse-project-folders";
import { ProjectDevicePicker } from "./project-device-picker";
import { useCreateProject, usePickFolder } from "./queries";

const folderName = (path: string) => (path.split(/[\\/]/).filter(Boolean).at(-1) ?? path).trim();

function CreateProjectDevice({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState("");
  const [device, setDevice] = useState(() => useRemoteHosts.getState().activeKey);
  const host = useRemoteHosts(({ hosts }) => hosts.find((item) => remoteHostKey(item) === device) ?? null);
  const connection = workspaceConnection(host);
  return (
    <CreateProjectForm
      key={connection.id}
      host={host}
      name={name}
      onNameChange={setName}
      onDeviceChange={(next) => setDevice(next ? remoteHostKey(next) : null)}
      onDone={onDone}
    />
  );
}

function CreateProjectForm({
  host,
  name,
  onNameChange,
  onDeviceChange,
  onDone,
}: {
  host: RemoteHost | null;
  name: string;
  onNameChange: (name: string) => void;
  onDeviceChange: (host: RemoteHost | null) => void;
  onDone: () => void;
}) {
  const { t } = useLingui();
  const [selection, setSelection] = useState<SelectedProjectFolder>();
  const [browseOpen, setBrowseOpen] = useState(false);
  const browseButton = useRef<HTMLButtonElement>(null);
  const restoreBrowseFocus = useRef(false);
  const create = useCreateProject(host);
  const pick = usePickFolder(host);
  const { client, id } = workspaceConnection(host);
  const desktopLocal = !host && !!rendererPlatform.nativeFolderToken;
  const capabilities = useQuery({
    queryKey: ["project-device", "capabilities", id],
    queryFn: () => client.ready(),
    retry: false,
    enabled: desktopLocal,
  });

  const path = selection?.path;
  const finalName = name.trim() || (path ? folderName(path) : "");
  const nativeFolders = desktopLocal && capabilities.data?.nativeFolders;
  const error =
    (create.error ? errorMessage(create.error) : undefined) ??
    (pick.error ? errorMessage(pick.error) : undefined);
  const canChoose = !create.isPending && !pick.isPending && !(desktopLocal && capabilities.isFetching);
  const chooseLabel = path ? t`Choose again` : t`Choose a folder`;

  useLayoutEffect(() => {
    if (browseOpen || !restoreBrowseFocus.current) return;
    restoreBrowseFocus.current = false;
    browseButton.current?.focus();
  }, [browseOpen]);

  function returnToProject() {
    restoreBrowseFocus.current = true;
    setBrowseOpen(false);
  }

  function choose(folder: SelectedProjectFolder) {
    setSelection(folder);
    if (browseOpen) returnToProject();
    create.reset();
  }

  function browseFolders() {
    if (nativeFolders) {
      pick.mutate(undefined, {
        onSuccess: ({ path: picked }) => picked && choose({ path: picked }),
      });
    } else {
      setBrowseOpen(true);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!selection || !finalName || pick.isPending || browseOpen || create.isPending) return;
    create.mutate({ name: finalName, ...selection }, { onSuccess: onDone });
  }

  return (
    <DialogContent
      className="flex max-h-[calc(100dvh-2rem)] w-[min(440px,calc(100vw-32px))] flex-col"
      onEscapeKeyDown={(event) => {
        if (!browseOpen) return;
        event.preventDefault();
        returnToProject();
      }}
    >
      <DialogCloseButton />
      {browseOpen ? (
        <BrowseProjectFolders
          client={client}
          initialFolder={selection?.folder}
          onBack={returnToProject}
          onSelect={choose}
        />
      ) : (
        <form onSubmit={submit} className="flex min-h-0 flex-col overflow-y-auto">
          <DialogBody>
            <DialogHeader title={t`Create project`} />
            <DialogDescription className="sr-only">{t`Create a project for a folder on the selected device`}</DialogDescription>
            <Input
              autoFocus
              size="lg"
              startSlot={
                <span className="flex shrink-0 text-secondary">
                  <FolderIcon />
                </span>
              }
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder={path ? folderName(path) : t`Project name`}
              aria-label={t`Project name`}
            />
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-default select-none">{t`Source folder`}</span>
              <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-default p-6 select-none">
                <ProjectDevicePicker host={host} onSelect={onDeviceChange} disabled={create.isPending} />
                {path ? (
                  <p className="max-w-full truncate text-sm text-default select-text" title={path}>
                    {path}
                  </p>
                ) : null}
                <Button ref={browseButton} variant="outline" onClick={browseFolders} disabled={!canChoose}>
                  <FolderIcon />
                  {chooseLabel}
                </Button>
              </div>
            </div>
            {error ? <Alert variant="danger">{error}</Alert> : null}
            <DialogFooter className="pt-3">
              <DialogClose asChild>
                <Button>{t`Cancel`}</Button>
              </DialogClose>
              <Button
                type="submit"
                variant="solid"
                color="primary"
                disabled={!path || !finalName || create.isPending || pick.isPending}
              >
                {t`Create project`}
              </Button>
            </DialogFooter>
          </DialogBody>
        </form>
      )}
    </DialogContent>
  );
}

export function CreateProjectDialog() {
  const open = useWorkspaceStore((state) => state.createProjectOpen);
  const set = useWorkspaceStore((state) => state.set);
  return (
    <Dialog open={open} onOpenChange={(next) => set({ createProjectOpen: next })}>
      {open ? <CreateProjectDevice onDone={() => set({ createProjectOpen: false })} /> : null}
    </Dialog>
  );
}
