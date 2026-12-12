import { useLingui } from "@lingui/react/macro";
import { Button } from "../button/button";
import { IconButton } from "../icon-button/icon-button";
import { ChevronRightIcon } from "../icons/icons";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../menu/menu";

export interface WebsitePreviewCardProps {
  title?: string;
  subtitle?: string;
  onOpen: () => void;
  destinations?: readonly { id: string; label: string; onSelect: () => void }[];
}

export function WebsitePreviewCard({ title, subtitle, onOpen, destinations }: WebsitePreviewCardProps) {
  const { t } = useLingui();
  const name = title ?? t`Website preview`;
  const open = t`Open`;
  return (
    <div className="relative flex w-full min-w-0 items-center gap-2 rounded-xl border border-default bg-surface pe-3 hover:bg-(--color-background-secondary-ghost-hover)/75">
      <button
        type="button"
        aria-label={t`Open ${name}`}
        onClick={onOpen}
        className="flex min-w-0 flex-1 cursor-interaction items-center gap-3 rounded-lg p-3 text-start after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-secondary text-(--color-text-accent)">
          <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="12" cy="12" r="9" />
            <ellipse cx="12" cy="12" rx="4" ry="9" />
            <path d="M3 12h18" />
          </svg>
        </span>
        <span className="flex min-w-0 flex-col">
          <span title={name} className="truncate text-base font-medium text-default">{name}</span>
          <span className="truncate text-sm text-secondary">{subtitle ?? t`Website`}</span>
        </span>
      </button>
      <div className="relative flex shrink-0 items-center">
        <Button type="button" variant="outline" size="sm" onClick={onOpen} className={destinations?.length ? "rounded-e-none" : undefined}>{open}</Button>
        {!!destinations?.length && (
          <Menu>
            <MenuTrigger asChild>
              <IconButton type="button" variant="outline" size="sm" className="rounded-s-none border-s-0" aria-label={t`Choose where to open`}>
                <ChevronRightIcon className="rotate-90" />
              </IconButton>
            </MenuTrigger>
            <MenuContent align="end" size="sm">
              {destinations.map(({ id, label, onSelect }) => <MenuItem key={id} onSelect={onSelect}>{label}</MenuItem>)}
            </MenuContent>
          </Menu>
        )}
      </div>
    </div>
  );
}
