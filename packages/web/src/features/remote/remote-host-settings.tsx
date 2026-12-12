import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { useLingui } from "@lingui/react/macro";
import { useRef, useState } from "react";
import { Pencil, Plus, ScanLine, Server, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pi-desktop/ui/components/dialog";
import { Button } from "@pi-desktop/ui/components/button";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { PairPhoneDialog } from "./pair-phone-dialog";
import { PairedDevicesDialog } from "./paired-devices-dialog";
import { RemoteHostDialog } from "./remote-host-dialog";
import { activeHost, remoteHostKey, useRemoteHosts, type RemoteHost } from "./remote-hosts";
import { removeWorkspace } from "./switch-workspace";

type HostAction = { type: "add" } | { type: "edit" | "remove"; host: RemoteHost };

export function RemoteHostSettings() {
  const { t } = useLingui();
  const hosts = useRemoteHosts((state) => state.hosts);
  const selected = useRemoteHosts(activeHost);
  const [action, setAction] = useState<HostAction | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const actionButton = useRef<HTMLButtonElement>(null);
  const removing = action?.type === "remove" ? action.host : undefined;

  function openAction(next: HostAction, trigger: HTMLButtonElement) {
    actionButton.current = trigger;
    setAction(next);
  }

  function restoreFocus() {
    const trigger = actionButton.current;
    (trigger?.isConnected ? trigger : addButton.current)?.focus();
  }

  return (
    <section aria-labelledby="remote-hosts-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-subtle pb-3">
        <h3 id="remote-hosts-heading" className="text-base font-medium text-emphasis">
          {t`Saved hosts`}
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          {rendererPlatform.kind === "desktop" && (
            <>
              <PairedDevicesDialog />
              <PairPhoneDialog />
            </>
          )}
          {rendererPlatform.canScanPairing() && (
            <Button className="h-8 gap-1.5 px-3" onClick={rendererPlatform.scanPairing}>
              <ScanLine size={15} aria-hidden="true" /> {t`Scan pairing QR code`}
            </Button>
          )}
          <Button
            ref={addButton}
            variant="solid"
            color="primary"
            className="h-8 gap-1.5 px-3"
            onClick={(event) => openAction({ type: "add" }, event.currentTarget)}
          >
            <Plus size={15} aria-hidden="true" /> {t`Add host`}
          </Button>
        </div>
      </div>

      <ul className="divide-y divide-subtle">
        {hosts.map((host) => (
          <li key={remoteHostKey(host)} className="flex min-w-0 flex-wrap items-center gap-3 py-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary-ghost-hover text-secondary">
              <Server size={18} strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2">
                <span className="min-w-0 truncate text-sm font-medium text-default">{host.name}</span>
                {host === selected ? <span className="text-xs text-secondary">{t`Active`}</span> : null}
              </div>
              <p className="mt-1 text-sm break-all text-tertiary">
                {host.relayUrl} <span aria-hidden="true">·</span> {t`Server ID`} {host.serverId}
              </p>
            </div>
            <div className="ms-auto flex shrink-0 items-center gap-1">
              <IconButton
                variant="transparent"
                size="xs"
                radius="full"
                aria-label={t`Edit ${host.name}`}
                title={t`Edit`}
                onClick={(event) => openAction({ type: "edit", host }, event.currentTarget)}
              >
                <Pencil size={16} strokeWidth={1.75} />
              </IconButton>
              <IconButton
                variant="transparent"
                size="xs"
                radius="full"
                aria-label={t`Remove ${host.name}`}
                title={t`Remove`}
                onClick={(event) => openAction({ type: "remove", host }, event.currentTarget)}
              >
                <Trash2 size={16} strokeWidth={1.75} />
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
      {!hosts.length ? (
        <p className="py-8 text-center text-sm text-tertiary">{t`No remote hosts yet`}</p>
      ) : null}

      <RemoteHostDialog
        open={action?.type === "add" || action?.type === "edit"}
        host={action?.type === "edit" ? action.host : undefined}
        onOpenChange={(open) => !open && setAction(null)}
        restoreFocus={restoreFocus}
      />

      <Dialog open={Boolean(removing)} onOpenChange={(open) => !open && setAction(null)}>
        <DialogContent
          className="w-[min(440px,calc(100dvw-32px))]"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            restoreFocus();
          }}
        >
          <div className="flex flex-col gap-3 p-6">
            <DialogTitle className="text-xl font-semibold text-emphasis">{t`Remove remote host`}</DialogTitle>
            <DialogDescription className="text-sm text-secondary">
              {t`“${removing?.name}” will be removed from the run location menu.`}
              {removing === selected && rendererPlatform.kind !== "mobile" ? (
                <> {t`The run location will switch back to this computer.`}</>
              ) : null}
            </DialogDescription>
            <div className="flex justify-end gap-2 pt-3">
              <DialogClose asChild>
                <Button>{t`Cancel`}</Button>
              </DialogClose>
              <Button
                variant="solid"
                color="danger"
                onClick={() => {
                  if (!removing) return;
                  removeWorkspace(removing);
                  setAction(null);
                }}
              >
                {t`Remove`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
