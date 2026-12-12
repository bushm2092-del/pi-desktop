import { useLingui } from "@lingui/react/macro";
import type { CustomModelProvider } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@pi-desktop/ui/components/dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import { ProviderError } from "./provider-ui";

export function RemoveProviderDialog({
  provider,
  revision,
}: {
  provider: CustomModelProvider;
  revision: string;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const [confirmedRevision, setConfirmedRevision] = useState<string>();
  const remove = useMutation({
    mutationFn: (revision: string) => rpc.request("models.removeProvider", { id: provider.id, revision }),
    onSuccess: () => setConfirmedRevision(undefined),
    onSettled: () => {
      void cache.invalidateQueries({ queryKey: ["model-providers"] });
      void cache.invalidateQueries({ queryKey: ["models"] });
    },
  });

  return (
    <Dialog
      open={confirmedRevision !== undefined}
      onOpenChange={(open) => {
        if (remove.isPending) return;
        remove.reset();
        setConfirmedRevision(open ? revision : undefined);
      }}
    >
      <DialogTrigger asChild>
        <Button size="md" variant="outline">{t`Delete provider`}</Button>
      </DialogTrigger>
      <DialogContent className="w-[min(440px,calc(100vw-32px))]">
        <div className="grid gap-3 p-6">
          <DialogTitle className="text-xl font-semibold text-emphasis">{t`Delete provider`}</DialogTitle>
          <DialogDescription className="text-sm text-secondary">
            {t`Delete “${provider.name}” and its model catalog from Pi’s models.json?`}
          </DialogDescription>
          {remove.error && <ProviderError>{errorMessage(remove.error)}</ProviderError>}
          <div className="flex justify-end gap-2 pt-3">
            <Button disabled={remove.isPending} onClick={() => setConfirmedRevision(undefined)}>
              {t`Cancel`}
            </Button>
            <Button
              variant="solid"
              color="danger"
              disabled={remove.isPending}
              onClick={() => confirmedRevision && remove.mutate(confirmedRevision)}
            >
              {t`Delete`}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
