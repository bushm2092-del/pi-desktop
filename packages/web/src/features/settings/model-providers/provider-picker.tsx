import { ProviderName } from "./provider-name";
import { useLingui } from "@lingui/react/macro";
import type { BuiltinModelProvider } from "@pi-desktop/protocol";
import { ListField, ListFieldAction } from "@pi-desktop/ui/components/list-field";
import { ChevronRightIcon, CloseIcon } from "@pi-desktop/ui/components/icons";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { useRef } from "react";
import { SearchInput } from "@pi-desktop/ui/components/search-input";

interface Props {
  providers: BuiltinModelProvider[];
  search: string;
  onSearch: (value: string) => void;
  onPick: (provider: BuiltinModelProvider) => void;
}

export function ProviderPicker({ providers, search, onSearch, onPick }: Props) {
  const { t } = useLingui();
  const input = useRef<HTMLInputElement>(null);
  const term = search.trim().toLowerCase();
  const matches = providers.filter(({ name, id }) => (name + " " + id).toLowerCase().includes(term));
  return (
    <>
      <div className="relative">
        <SearchInput
          ref={input}
          className="pe-9"
          size="lg"
          label={t`Search providers`}
          placeholder={t`Search providers`}
          value={search}
          onChange={(event) => onSearch(event.target.value)}
        />
        {search && (
          <IconButton
            aria-label={t`Clear search`}
            size="xs"
            className="absolute end-1.5 top-1/2 -translate-y-1/2"
            onClick={() => {
              onSearch("");
              input.current?.focus();
            }}
          >
            <CloseIcon />
          </IconButton>
        )}
      </div>
      {matches.length ? (
        <ListField radius="xl" className="overscroll-contain">
          {matches.map((provider) => (
            <ListFieldAction key={provider.id} onClick={() => onPick(provider)}>
              <span className="min-w-0 flex-1 truncate text-start">
                <ProviderName id={provider.id}>{provider.name}</ProviderName>
              </span>
              <ChevronRightIcon className="text-tertiary" />
            </ListFieldAction>
          ))}
        </ListField>
      ) : (
        <p role="status" className="py-3 text-sm text-secondary">{t`No matching providers`}</p>
      )}
    </>
  );
}
