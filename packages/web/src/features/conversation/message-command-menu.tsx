import { useLingui } from "@lingui/react/macro";
import { Ellipsis, RotateCcw } from "lucide-react";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { SessionForkIcon, SessionHierarchyIcon } from "@pi-desktop/ui/components/icons";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { MessageActionButton } from "@pi-desktop/ui/components/message-actions";

export interface MessageMenuItem {
  id: string;
  label: string;
  onSelect: () => void;
}

interface MessageCommandMenuProps {
  actionBar?: boolean;
  disabled?: boolean;
  error?: string;
  onRetry?: () => void;
  onFork?: () => void;
  onOpenTree?: () => void;
  items?: readonly MessageMenuItem[];
}

export function MessageCommandMenu({
  actionBar,
  disabled,
  error,
  onRetry,
  onFork,
  onOpenTree,
  items,
}: MessageCommandMenuProps) {
  const { t } = useLingui();

  return (
    <>
      {onRetry || onFork || onOpenTree || items?.length ? (
        <Menu>
          <MenuTrigger asChild>
            {actionBar ? (
              <MessageActionButton aria-label={t`More actions`} disabled={disabled}>
                <Ellipsis />
              </MessageActionButton>
            ) : (
              <IconButton
                variant="transparent"
                size="xs"
                radius="full"
                aria-label={t`Message actions`}
                disabled={disabled}
              >
                <Ellipsis size={15} />
              </IconButton>
            )}
          </MenuTrigger>
          <MenuContent>
            {onRetry ? (
              <MenuItem icon={<RotateCcw size={15} />} onSelect={onRetry}>
                {t`Retry in a new branch`}
              </MenuItem>
            ) : null}
            {onFork ? (
              <MenuItem icon={<SessionForkIcon />} onSelect={onFork}>
                {t`Branch to a new chat`}
              </MenuItem>
            ) : null}
            {onOpenTree ? (
              <MenuItem icon={<SessionHierarchyIcon />} onSelect={onOpenTree}>
                {t`Session tree`}
              </MenuItem>
            ) : null}
            {items?.map(({ id, label, onSelect }) => (
              <MenuItem key={id} onSelect={onSelect}>
                {label}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
      ) : null}
      <MessageCommandError error={error} />
    </>
  );
}

export function MessageCommandError({ error }: { error?: string }) {
  return error ? (
    <span role="alert" className="mt-1 text-[11px]/4 text-tertiary opacity-60">
      {error}
    </span>
  ) : null;
}
