import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import type { MethodResult } from "@pi-desktop/protocol";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from "@pi-desktop/ui/components/dialog";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Smartphone } from "lucide-react";
import { useState } from "react";
import { workspaceConnection } from "../rpc/workspaces";

const devicesKey = ["mobile-pairing", "devices"] as const;
type Devices = MethodResult<"mobilePairing.devices">;

function PairedDevices() {
  const { t, i18n } = useLingui();
  const { client, cache } = workspaceConnection(null);
  const [selectedId, setSelectedId] = useState<string>();
  const devices = useQuery(
    {
      queryKey: devicesKey,
      queryFn: () => client.request("mobilePairing.devices", {}),
      staleTime: 0,
      refetchInterval: 5_000,
    },
    cache,
  );
  const revoke = useMutation(
    {
      mutationFn: (deviceId: string) => client.request("mobilePairing.revokeDevice", { deviceId }),
      onSuccess: (_, deviceId) => {
        cache.setQueryData<Devices>(devicesKey, (current) => current?.filter(({ id }) => id !== deviceId));
        setSelectedId(undefined);
        void cache.invalidateQueries({ queryKey: devicesKey });
      },
      onError: () => {
        void cache.invalidateQueries({ queryKey: devicesKey });
      },
    },
    cache,
  );
  const dateFormat = new Intl.DateTimeFormat(i18n.locale, { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="flex flex-col gap-4 p-5">
      <DialogHeader title={t`Paired devices`} description={t`These devices can connect to this computer.`} />
      {devices.isPending && (
        <p role="status" className="text-sm text-tertiary">{t`Loading paired devices…`}</p>
      )}
      {devices.isError && (
        <Alert variant="danger">
          {errorMessage(devices.error)}
        </Alert>
      )}
      {devices.data === null && (
        <p className="text-sm text-tertiary">{t`Update the relay to manage paired devices.`}</p>
      )}
      {devices.data?.length === 0 && <p className="text-sm text-tertiary">{t`No paired devices yet.`}</p>}
      {!!devices.data?.length && (
        <ul className="divide-y divide-subtle border-y border-subtle">
          {devices.data.map((device) => {
            const name = device.platform ?? t`Paired device`;
            const id = device.id.slice(0, 8);
            return (
              <li key={device.id} className="py-3">
                <div className="flex items-center gap-3">
                  <Smartphone size={18} className="shrink-0 text-secondary" aria-hidden="true" />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-medium text-emphasis">{name}</span>
                      <span className="text-xs text-tertiary">{id}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-2 text-xs text-tertiary">
                      <span>{device.connected ? t`Connected` : t`Offline`}</span>
                      {device.pairedAt !== null && <span>{dateFormat.format(device.pairedAt)}</span>}
                    </div>
                  </div>
                  <Button
                    className="h-8 shrink-0 px-3"
                    aria-label={t`Remove device ${name} (${id})`}
                    aria-expanded={selectedId === device.id}
                    disabled={revoke.isPending}
                    onClick={() => {
                      revoke.reset();
                      setSelectedId(selectedId === device.id ? undefined : device.id);
                    }}
                  >
                    {t`Remove`}
                  </Button>
                </div>
                {selectedId === device.id && (
                  <div className="mt-3 flex flex-col gap-2 ps-[30px]">
                    <p className="text-sm text-secondary">
                      {t`This device will disconnect and will need to pair again.`}
                    </p>
                    {revoke.isError && (
                      <Alert variant="danger">
                        {errorMessage(revoke.error)}
                      </Alert>
                    )}
                    <div className="flex justify-end gap-2">
                      <Button disabled={revoke.isPending} onClick={() => setSelectedId(undefined)}>
                        {t`Cancel`}
                      </Button>
                      <Button
                        variant="solid"
                        color="danger"
                        disabled={revoke.isPending}
                        onClick={() => revoke.mutate(device.id)}
                      >
                        {revoke.isPending ? t`Removing…` : t`Remove device`}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <DialogFooter>
        {devices.isError && <Button onClick={() => void devices.refetch()}>{t`Retry`}</Button>}
        <DialogClose asChild>
          <Button>{t`Close`}</Button>
        </DialogClose>
      </DialogFooter>
    </div>
  );
}

export function PairedDevicesDialog() {
  const { t } = useLingui();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-8 gap-1.5 px-3">
          <Smartphone size={15} aria-hidden="true" />
          {t`Paired devices`}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[min(440px,calc(100dvw-32px))] max-h-[calc(100dvh-32px)] overflow-y-auto">
        {open && <PairedDevices />}
      </DialogContent>
    </Dialog>
  );
}
