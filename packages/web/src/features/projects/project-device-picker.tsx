import { Trans, useLingui } from "@lingui/react/macro";
import { ChevronDown } from "lucide-react";
import { Menu, MenuContent, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { RemoteLocationItems } from "../remote/remote-location-items";
import type { RemoteHost } from "../remote/remote-hosts";

export function ProjectDevicePicker({
  host,
  onSelect,
  disabled,
}: {
  host: RemoteHost | null;
  onSelect: (host: RemoteHost | null) => void;
  disabled: boolean;
}) {
  const { t } = useLingui();
  const device = host?.name ?? t`This computer`;
  return (
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label={t`Project device`}
          disabled={disabled}
          className="cursor-interaction flex max-w-full min-w-0 items-center justify-center gap-1 rounded-md text-sm text-secondary outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50"
        >
          <span className="min-w-0 truncate">
            <Trans>Add a folder on <span className="text-default">{device}</span></Trans>
          </span>
          <ChevronDown size={16} strokeWidth={1.5} className="shrink-0 text-default" aria-hidden="true" />
        </button>
      </MenuTrigger>
      <MenuContent align="center" className="max-h-72">
        <RemoteLocationItems host={host} localLabel={t`This computer`} onSelect={onSelect} />
      </MenuContent>
    </Menu>
  );
}
