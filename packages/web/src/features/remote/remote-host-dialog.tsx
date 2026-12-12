import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { PairingInvitation } from "@pi-desktop/platform/pairing";
import { pairRemoteHost } from "@pi-desktop/client";
import { relayAddress } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from "@pi-desktop/ui/components/dialog";
import { Input } from "@pi-desktop/ui/components/input";
import { forgetWorkspaceConnection } from "../rpc/workspaces";
import { remoteHostKey, useRemoteHosts, type RemoteHost } from "./remote-hosts";
import { switchWorkspace } from "./switch-workspace";

const inputClass =
  "rounded-xl bg-(--color-background-primary-soft) text-sm focus:border-(--color-token-border-heavy) focus-visible:border-(--color-token-border-heavy)";

function RemoteHostForm({
  host,
  pairing,
  autoPair,
  connectOnAdd,
  onDone,
}: {
  host?: RemoteHost;
  pairing?: PairingInvitation | null;
  autoPair?: boolean;
  connectOnAdd: boolean;
  onDone: () => void;
}) {
  const { t } = useLingui();
  const [name, setName] = useState(host?.name ?? "");
  const [url, setUrl] = useState(host?.relayUrl ?? pairing?.relay ?? "");
  const [code, setCode] = useState(pairing?.code ?? "");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const attempt = useRef<AbortController>(null);
  useEffect(() => () => attempt.current?.abort(), []);
  useEffect(() => {
    if (!autoPair) return;
    const submit = window.setTimeout(() => form.current?.requestSubmit(), 0);
    return () => window.clearTimeout(submit);
  }, [autoPair]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (attempt.current) return;
    setError("");
    const { saveHost } = useRemoteHosts.getState();
    if (host) {
      try {
        saveHost({ ...host, name: name.trim() });
        onDone();
      } catch {
        setError(t`Unable to save the remote host.`);
      }
      return;
    }

    const controller = new AbortController();
    attempt.current = controller;
    setPending(true);
    try {
      const relayUrl = relayAddress(url).href;
      const paired = await pairRemoteHost(relayUrl, code, controller.signal);
      if (controller.signal.aborted) return;
      const next = { ...paired, name: name.trim() || paired.name, relayUrl };
      saveHost(next);
      forgetWorkspaceConnection(remoteHostKey(next));
      onDone();
      if (connectOnAdd) switchWorkspace(next);
    } catch (error) {
      if (!controller.signal.aborted)
        setError(error instanceof Error ? errorMessage(error) : t`Unable to pair this host.`);
    } finally {
      attempt.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <form ref={form} onSubmit={submit} className="flex flex-col gap-4 p-5">
      <DialogHeader
        title={host ? t`Edit remote host` : t`Add remote host`}
        description={
          host
            ? t`Edit the display name of this paired host.`
            : autoPair
              ? t`Connecting to the host from your pairing invitation.`
              : pairing
                ? t`Confirm the relay address and pair this host.`
                : t`Enter the relay URL and the one-time pairing code.`
        }
      />

      <fieldset disabled={pending} className="flex min-w-0 flex-col gap-3.5">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t`Host name`}
          <Input
            autoFocus={!pairing}
            className={inputClass}
            value={name}
            maxLength={64}
            placeholder={t`e.g. Development server`}
            onChange={(event) => setName(event.target.value)}
            required={!!host}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t`WebSocket relay URL`}
          <Input
            className={inputClass}
            value={url}
            maxLength={2048}
            placeholder="wss://relay.example.com"
            onChange={(event) => setUrl(event.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            readOnly={!!host}
            required
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {host ? t`Server ID` : t`Pairing code`}
          <Input
            className={inputClass}
            type={host ? "text" : "password"}
            value={host?.serverId ?? code}
            maxLength={128}
            onChange={(event) => setCode(event.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            readOnly={!!host}
            required
          />
        </label>
      </fieldset>

      {error ? (
        <Alert variant="danger">
          {error}
        </Alert>
      ) : null}

      <DialogFooter>
        <DialogClose asChild>
          <Button>{t`Cancel`}</Button>
        </DialogClose>
        <Button
          type="submit"
          variant="solid"
          color="primary"
          disabled={pending || (host ? !name.trim() : !url.trim() || !code.trim())}
        >
          {host ? t`Save` : pending ? t`Pairing…` : t`Pair host`}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RemoteHostDialog({
  open,
  onOpenChange,
  host,
  pairing,
  autoPair,
  connectOnAdd = false,
  restoreFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  host?: RemoteHost;
  pairing?: PairingInvitation | null;
  autoPair?: boolean;
  connectOnAdd?: boolean;
  restoreFocus: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[min(440px,calc(100dvw-32px))] max-h-[calc(100dvh-32px)] overflow-y-auto"
        onOpenAutoFocus={autoPair ? (event) => event.preventDefault() : undefined}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogCloseButton />
        {open ? (
          <RemoteHostForm
            host={host}
            pairing={pairing}
            autoPair={autoPair}
            connectOnAdd={connectOnAdd}
            onDone={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
