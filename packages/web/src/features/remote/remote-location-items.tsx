import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { useLingui } from "@lingui/react/macro";
import { Check, Server } from "lucide-react";
import { MenuItem, MenuLabel, MenuSeparator } from "@pi-desktop/ui/components/menu";
import { ComputerIcon } from "@/components/icons";
import { remoteHostKey, useRemoteHosts, type RemoteHost } from "./remote-hosts";

const selectedMark = <Check size={16} aria-hidden="true" />;

export function RemoteLocationItems({
  host,
  localLabel,
  onSelect,
}: {
  host: RemoteHost | null;
  localLabel?: string;
  onSelect: (host: RemoteHost | null) => void;
}) {
  const { t } = useLingui();
  const hosts = useRemoteHosts((state) => state.hosts);
  const showLocal = rendererPlatform.kind !== "mobile";
  return (
    <>
      {showLocal && (
        <MenuItem
          icon={<ComputerIcon />}
          trailing={!host ? selectedMark : undefined}
          onSelect={() => onSelect(null)}
        >
          {localLabel ?? t`This computer`}
        </MenuItem>
      )}
      {hosts.length ? (
        <>
          {showLocal && <MenuSeparator />}
          <MenuLabel>{t`Remote hosts`}</MenuLabel>
          {hosts.map((item) => (
            <MenuItem
              key={remoteHostKey(item)}
              icon={<Server size={16} strokeWidth={1.75} />}
              description={new URL(item.relayUrl).host}
              trailing={item === host ? selectedMark : undefined}
              onSelect={() => onSelect(item)}
            >
              {item.name}
            </MenuItem>
          ))}
        </>
      ) : null}
    </>
  );
}
