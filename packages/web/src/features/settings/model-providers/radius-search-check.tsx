import { useLingui } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@pi-desktop/ui/components/button";
import { Globe } from "lucide-react";
import { useRpc } from "../../rpc/rpc-provider";
import { SettingRow } from "../settings-controls";

export function RadiusSearchCheck({ disabled }: { disabled?: boolean }) {
  const { t } = useLingui();
  const rpc = useRpc();
  const check = useQuery({
    queryKey: ["radius-organization-search"],
    queryFn: () => rpc.request("models.radiusSearch.check", {}),
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const messages = {
    disabled: t`Your organization has web search turned off. An owner or admin can enable it in Radius.`,
    parallel_free_fast: t`Enabled · Free`,
    parallel_zdr_fast: t`Enabled · Fast with zero data retention (paid)`,
    parallel_zdr_advanced: t`Enabled · Advanced with zero data retention (paid)`,
    sign_in_required: t`Sign in to Radius again to check web search.`,
    forbidden: t`Your account does not have permission to view this setting.`,
    unavailable: t`Could not check Radius. Check your connection and try again.`,
  };
  const status = check.isError ? "unavailable" : check.data?.status;
  return (
    <SettingRow
      title={t`Web search`}
      icon={<Globe size={16} aria-hidden="true" />}
      description={<span role="status">{check.isFetching || !status ? t`Checking Radius…` : messages[status]}</span>}
    >
      {status === "disabled" && (
        <Button size="sm" variant="soft" asChild>
          <a href="https://radius.earendil.com/o/-/web-search" target="_blank" rel="noreferrer">{t`Organization settings`}</a>
        </Button>
      )}
      <Button size="sm" variant="ghost" disabled={disabled || check.isFetching} onClick={() => void check.refetch()}>
        {t`Check again`}
      </Button>
    </SettingRow>
  );
}
