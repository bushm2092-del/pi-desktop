import { ArchiveIcon, PinIcon } from "@/components/icons";
import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { Tooltip } from "@pi-desktop/ui/components/tooltip";

export function ThreadQuickActions({
  pinned,
  disabled,
  onTogglePin,
  onArchive,
}: {
  pinned: boolean;
  disabled: boolean;
  onTogglePin: () => void;
  onArchive: () => void;
}) {
  const { t } = useLingui();
  const pinLabel = pinned ? t`Unpin` : t`Pin`;
  const archiveLabel = t`Archive`;

  return (
    <>
      <Tooltip content={pinLabel}>
        <IconButton
          variant="transparent"
          size="2xs"
          aria-label={pinLabel}
          selected={pinned}
          disabled={disabled}
          onClick={onTogglePin}
        >
          <PinIcon />
        </IconButton>
      </Tooltip>
      <Tooltip content={archiveLabel}>
        <IconButton
          variant="transparent"
          size="2xs"
          aria-label={archiveLabel}
          disabled={disabled}
          onClick={onArchive}
        >
          <ArchiveIcon />
        </IconButton>
      </Tooltip>
    </>
  );
}
