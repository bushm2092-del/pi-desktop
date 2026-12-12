import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { ApplicationError } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { Unplug } from "lucide-react";
import { useConnectionStatus } from "./rpc-provider";

export function ConnectionNotice() {
  const { t } = useLingui();
  const { configured, error, reconnectAttempt } = useConnectionStatus();
  if (reconnectAttempt === null && !error) return null;

  const pairingInvalid = error instanceof ApplicationError && error.issue === "remotePairingInvalid";
  const reconnecting = reconnectAttempt !== null;
  const message = reconnecting
    ? t`Reconnecting · Attempt ${reconnectAttempt}`
    : configured
      ? errorMessage(error!)
      : import.meta.env.DEV
        ? t`The local service is not configured. Run pnpm dev from the repository root.`
        : t`The local service is not configured. Open this page from Pi Desktop or the local server.`;

  return (
    <Alert
      variant={reconnecting ? "warning" : "danger"}
      role={reconnecting ? "status" : "alert"}
      icon={
        <Unplug
          size={16}
          className={reconnecting ? "text-(--color-text-warning)" : "text-(--color-text-danger)"}
          aria-hidden="true"
        />
      }
      className="mx-3 mt-2 shrink-0 tabular-nums"
      action={
        pairingInvalid && rendererPlatform.canScanPairing() ? (
          <Button size="xs" variant="outline" onClick={rendererPlatform.scanPairing}>
            {t`Scan pairing QR code`}
          </Button>
        ) : null
      }
    >
      {message}
    </Alert>
  );
}
