import { useLingui } from "@lingui/react/macro";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import type { PairingInvitation } from "@pi-desktop/platform/pairing";
import { Button } from "@pi-desktop/ui/components/button";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { RemoteHostDialog } from "./remote-host-dialog";
import { activeHost, remoteHostKey, useRemoteHosts } from "./remote-hosts";
import { switchWorkspace } from "./switch-workspace";

export function MobileWorkspace({
  initialPairing,
  children,
}: {
  initialPairing: PairingInvitation | null;
  children: ReactNode;
}) {
  const { t } = useLingui();
  const host = useRemoteHosts(activeHost);
  const hosts = useRemoteHosts((state) => state.hosts);
  const [pairing, setPairing] = useState(initialPairing);
  const [open, setOpen] = useState(!!initialPairing);
  const addButton = useRef<HTMLButtonElement>(null);
  const canScan = rendererPlatform.canScanPairing();

  useEffect(() => {
    if (!host) return rendererPlatform.applyTheme("system");
  }, [host]);

  return (
    <>
      {host ? (
        children
      ) : (
        <main className="grid min-h-dvh place-items-center bg-surface p-5 text-default">
          <section className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
            <h1 className="text-2xl font-semibold text-emphasis">Pi Mobile</h1>
            <p className="text-sm text-secondary">{t`Pair a Pi host to use your workspace on this device.`}</p>
            {hosts.length ? (
              <ul className="flex w-full flex-col gap-2">
                {hosts.map((item) => (
                  <li key={remoteHostKey(item)}>
                    <Button className="w-full" onClick={() => switchWorkspace(item)}>
                      {item.name}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
            {canScan ? (
              <Button
                variant="solid"
                color="primary"
                onClick={rendererPlatform.scanPairing}
              >{t`Scan pairing QR code`}</Button>
            ) : null}
            <Button
              ref={addButton}
              variant={canScan ? undefined : "solid"}
              color={canScan ? undefined : "primary"}
              onClick={() => setOpen(true)}
            >{t`Add host`}</Button>
          </section>
        </main>
      )}
      <RemoteHostDialog
        open={open}
        pairing={pairing}
        autoPair={canScan && !!pairing}
        connectOnAdd
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setPairing(null);
        }}
        restoreFocus={() => addButton.current?.focus()}
      />
    </>
  );
}
