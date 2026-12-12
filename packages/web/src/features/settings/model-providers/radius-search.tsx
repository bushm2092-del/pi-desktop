import { useLingui } from "@lingui/react/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@pi-desktop/ui/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@pi-desktop/ui/components/dialog";
import { createContext, useContext, useState, type ReactNode } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import { ProviderError } from "./provider-ui";

import { RadiusSearchCheck } from "./radius-search-check";
import { Globe } from "lucide-react";
import { SettingRow } from "../settings-controls";

const RadiusSearchContext = createContext<{ request: () => void; openDialog: () => void; enabled?: boolean; failed: boolean; retry: () => void } | null>(null);
const queryKey = ["mcp", "radius-search-status"];

export function useRadiusSearch() {
  const context = useContext(RadiusSearchContext);
  if (!context) throw new Error("Missing RadiusSearchProvider");
  return context;
}

export function RadiusSearchAction({ disabled }: { disabled?: boolean }) {
  const { t } = useLingui();
  const { openDialog, enabled, failed, retry } = useRadiusSearch();
  if (enabled && !failed) return <RadiusSearchCheck disabled={disabled} />;
  return (
    <SettingRow title={t`Web search`} icon={<Globe size={16} aria-hidden="true" />}>
      {failed ? (
        <Button size="sm" variant="ghost" disabled={disabled} onClick={retry}>{t`Retry`}</Button>
      ) : enabled === false ? (
        <Button size="sm" variant="soft" disabled={disabled} onClick={openDialog}>{t`Enable`}</Button>
      ) : (
        <span role="status" className="text-sm text-secondary">{t`Loading…`}</span>
      )}
    </SettingRow>
  );
}

export function RadiusSearchProvider({ children }: { children: ReactNode }) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const [open, setOpen] = useState(false);
  const status = useQuery({ queryKey, queryFn: () => rpc.request("models.radiusSearch.status", {}), staleTime: 0 });
  const enable = useMutation({
    mutationFn: () => rpc.request("models.radiusSearch.enable", {}),
    onSuccess: (result) => {
      cache.setQueryData(queryKey, result);
      setOpen(false);
      void cache.invalidateQueries({ queryKey: ["mcp"] });
    },
  });
  async function request() {
    const result = await status.refetch();
    if (result.data?.enabled && !result.error) return;
    openDialog();
  }
  function openDialog() {
    enable.reset();
    setOpen(true);
  }

  return (
    <RadiusSearchContext.Provider value={{ request, openDialog, enabled: status.data?.enabled, failed: status.isError, retry: () => void status.refetch() }}>
      {children}
      <Dialog open={open} onOpenChange={(value) => { if (!enable.isPending) setOpen(value); }}>
        <DialogContent className="w-[min(440px,calc(100vw-32px))]">
          <div className="grid gap-3 p-6">
            <DialogTitle className="text-xl font-semibold text-emphasis">{t`Enable Radius web search?`}</DialogTitle>
            <DialogDescription className="text-sm text-secondary">
              {t`Connect Radius MCP using your signed-in account. Pi can use search and other Radius tools your account can access. Your organization controls search availability and pricing.`}
            </DialogDescription>
            {enable.error && <ProviderError>{errorMessage(enable.error)}</ProviderError>}
            <div className="flex justify-end gap-2">
              <Button disabled={enable.isPending} onClick={() => setOpen(false)}>{t`Not now`}</Button>
              <Button color="primary" variant="solid" disabled={enable.isPending} onClick={() => enable.mutate()}>
                {t`Enable web search`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </RadiusSearchContext.Provider>
  );
}
