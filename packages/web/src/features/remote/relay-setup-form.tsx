import { useLingui } from "@lingui/react/macro";
import { mobilePairingMethods, type MethodResult } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { DialogClose } from "@pi-desktop/ui/components/dialog";
import { Input } from "@pi-desktop/ui/components/input";
import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { errorMessage } from "@/i18n/error-message";
import { workspaceConnection } from "../rpc/workspaces";

export function RelaySetupForm({
  onConnected,
}: {
  onConnected: (status: MethodResult<"mobilePairing.status">) => void;
}) {
  const { t } = useLingui();
  const { client, cache } = workspaceConnection(null);
  const setup = useQuery(
    {
      queryKey: ["mobile-pairing", "setup"],
      queryFn: () => client.request("mobilePairing.setup", {}),
      staleTime: 0,
    },
    cache,
  );
  const [relay, setRelay] = useState<string>();
  const [web, setWeb] = useState<string>();
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<Error>();
  const failure = error ?? setup.error;
  const relayUrl = relay ?? setup.data?.relayUrl ?? "";
  const webUrl = web ?? setup.data?.webUrl ?? "";
  const params = mobilePairingMethods["mobilePairing.connect"].params.safeParse({
    relayUrl,
    webUrl,
  });

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!params.success || connecting) return;
    setConnecting(true);
    setError(undefined);
    try {
      const status = await client.request("mobilePairing.connect", params.data);
      onConnected(status);
    } catch (error) {
      setError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      setConnecting(false);
    }
  }

  return (
    <form onSubmit={connect} className="flex flex-col gap-4" aria-busy={connecting}>
      <fieldset disabled={connecting} className="flex min-w-0 flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t`WebSocket relay URL`}
          <Input
            type="url"
            value={relayUrl}
            maxLength={1024}
            required
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => setRelay(event.currentTarget.value)}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t`Mobile Web address`}
          <Input
            type="url"
            value={webUrl}
            maxLength={1024}
            required
            autoCapitalize="off"
            spellCheck={false}
            onChange={(event) => setWeb(event.currentTarget.value)}
          />
        </label>
      </fieldset>
      {failure && (
        <Alert variant="danger">
          {errorMessage(failure)}
        </Alert>
      )}
      <div className="flex justify-end gap-2">
        <DialogClose asChild>
          <Button>{t`Close`}</Button>
        </DialogClose>
        <Button variant="solid" color="primary" type="submit" disabled={!params.success || connecting}>
          {connecting ? t`Connecting to relay…` : t`Connect to relay`}
        </Button>
      </div>
    </form>
  );
}
