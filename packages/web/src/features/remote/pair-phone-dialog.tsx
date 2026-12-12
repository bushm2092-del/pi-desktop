import { useLingui } from "@lingui/react/macro";
import { pairingLink } from "@pi-desktop/platform/pairing";
import { mobileWebUrlSchema, type MethodResult } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import {
  Dialog,
  DialogClose,
  DialogCloseButton,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from "@pi-desktop/ui/components/dialog";
import { Input } from "@pi-desktop/ui/components/input";
import { useMutation, useQuery } from "@tanstack/react-query";
import { QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
import { errorMessage } from "@/i18n/error-message";
import { workspaceConnection } from "../rpc/workspaces";
import { RelaySetupForm } from "./relay-setup-form";

type PairingStatus = MethodResult<"mobilePairing.status">;
const statusKey = ["mobile-pairing", "status"] as const;

function PairPhoneForm() {
  const { t, i18n } = useLingui();
  const { client, cache } = workspaceConnection(null);
  const status = useQuery(
    {
      queryKey: statusKey,
      queryFn: () => client.request("mobilePairing.status", {}),
      staleTime: 0,
      refetchInterval: (query) => (query.state.data?.relay === "offline" ? 3_000 : false),
    },
    cache,
  );
  const [editingSetup, setEditingSetup] = useState(false);
  const [editedUrl, setEditedUrl] = useState<string>();
  const [expired, setExpired] = useState(false);
  const webUrl = editedUrl ?? status.data?.webUrl ?? "";
  const invite = useMutation(
    {
      mutationFn: async (url: string) => {
        const { code, expiresAt, relayUrl } = await client.request("mobilePairing.create", { webUrl: url });
        const link = pairingLink(new URL(url), new URL(relayUrl), code);
        return { expiresAt, image: await QRCode.toDataURL(link, { errorCorrectionLevel: "M", width: 512 }) };
      },
      onSuccess: (_, webUrl) => cache.setQueryData<PairingStatus>(statusKey, { relay: "ready", webUrl }),
      onError: () => {
        void status.refetch();
      },
    },
    cache,
  );
  const expiresAt = invite.data?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    const expiry = window.setTimeout(() => setExpired(true), Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(expiry);
  }, [expiresAt]);

  function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = mobileWebUrlSchema.safeParse(webUrl);
    if (!address.success || status.data?.relay !== "ready" || invite.isPending) return;
    setExpired(false);
    invite.mutate(address.data);
  }

  const error = invite.error ?? status.error;
  const relayStatus = status.data?.relay;
  const showSetup = editingSetup || relayStatus === "unconfigured" || relayStatus === "insecure";

  function connected(result: PairingStatus) {
    cache.setQueryData(statusKey, result);
    setEditingSetup(false);
    setEditedUrl(undefined);
    invite.reset();
  }
  const unavailable =
    relayStatus &&
    {
      unconfigured: t`Connect this computer to a relay to pair a phone.`,
      insecure: t`Phone pairing requires a WSS relay address.`,
      offline: t`Waiting for this computer to connect to the relay.`,
      unsupported: t`Update the relay to enable phone pairing from settings.`,
      ready: null,
    }[relayStatus];

  return (
    <div className="flex flex-col gap-4 p-5">
      <DialogHeader
        title={t`Pair a phone`}
        description={t`Open Pi Mobile on your phone and scan the pairing QR code to connect to this computer.`}
      />
      {showSetup ? (
        <RelaySetupForm onConnected={connected} />
      ) : (
        <form onSubmit={generate} className="flex flex-col gap-4">
          {relayStatus === "ready" && (
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              {t`Mobile Web address`}
              <Input
                type="url"
                value={webUrl}
                placeholder="https://pi.example.com/"
                maxLength={1024}
                required
                disabled={invite.isPending}
                autoCapitalize="off"
                spellCheck={false}
                onChange={(event) => {
                  setEditedUrl(event.target.value);
                  setExpired(false);
                  invite.reset();
                }}
              />
              <span className="text-xs font-normal text-tertiary">{t`Enter the HTTPS address that serves your Pi Desktop Web app.`}</span>
            </label>
          )}
          {invite.data && !expired && (
            <figure className="flex flex-col items-center gap-2">
              <img
                className="size-56 max-w-full rounded-lg bg-white"
                src={invite.data.image}
                alt={t`One-time phone pairing QR code`}
              />
              <figcaption className="text-center text-sm text-tertiary">{t`Expires at ${new Date(invite.data.expiresAt).toLocaleTimeString(i18n.locale, { hour: "numeric", minute: "2-digit" })}. Use this code once.`}</figcaption>
            </figure>
          )}
          {status.isPending && (
            <p role="status" className="text-sm text-tertiary">{t`Checking relay connection…`}</p>
          )}
          {unavailable && (
            <p role="status" className="text-sm text-tertiary">
              {unavailable}
            </p>
          )}
          {expired && (
            <p role="status" className="text-sm text-tertiary">{t`The pairing QR code has expired.`}</p>
          )}
          {error && (
            <Alert variant="danger">
              {errorMessage(error)}
            </Alert>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button>{t`Close`}</Button>
            </DialogClose>
            {relayStatus === "ready" && (
              <Button
                variant="solid"
                color="primary"
                type="submit"
                disabled={!mobileWebUrlSchema.safeParse(webUrl).success || invite.isPending}
              >
                {invite.isPending ? t`Generating…` : t`Generate QR code`}
              </Button>
            )}
            {(relayStatus === "offline" || relayStatus === "unsupported") && (
              <Button onClick={() => setEditingSetup(true)}>{t`Configure relay`}</Button>
            )}
            {status.isError && <Button onClick={() => void status.refetch()}>{t`Retry`}</Button>}
          </DialogFooter>
        </form>
      )}
    </div>
  );
}

export function PairPhoneDialog() {
  const { t } = useLingui();
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-8 gap-1.5 px-3">
          <QrCode size={15} aria-hidden="true" />
          {t`Pair a phone`}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[min(440px,calc(100dvw-32px))] max-h-[calc(100dvh-32px)] overflow-y-auto">
        <DialogCloseButton />
        {open && <PairPhoneForm />}
      </DialogContent>
    </Dialog>
  );
}
