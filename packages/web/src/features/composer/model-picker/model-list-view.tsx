import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import type { Model, ModelSelection } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { PopoverLabel, PopoverOption } from "@pi-desktop/ui/components/popover";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { sameModel } from "../models";

/** 模型数量超过它才显示搜索框。 */
const SEARCH_THRESHOLD = 8;

interface ModelListViewProps {
  selection: ModelSelection | null;
  models: Model[] | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  onSelect: (model: Model) => void;
}

export function ModelListView({
  selection,
  models = [],
  loading,
  error,
  onRetry,
  onSelect,
}: ModelListViewProps) {
  const { t } = useLingui();
  const [query, setQuery] = useState("");
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = models.filter(({ name, provider, id }) => {
    const label = [name, provider, id].join(" ").toLowerCase();
    return terms.every((term) => label.includes(term));
  });
  const selectedIndex = matches.findIndex((model) => sameModel(selection, model));
  if (selectedIndex > 0) matches.unshift(...matches.splice(selectedIndex, 1));

  return (
    <div className="flex min-h-0 w-72 flex-col" role="radiogroup" aria-label={t`Choose a model`}>
      <PopoverLabel>{t`Choose a model`}</PopoverLabel>
      {models.length > SEARCH_THRESHOLD ? (
        <SearchInput
          label={t`Search models`}
          placeholder={t`Search models`}
          className="mx-1 mb-1 h-8"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      ) : null}
      <div className="flex max-h-72 flex-col overflow-y-auto overscroll-contain">
        {matches.map((model) => (
          <PopoverOption
            key={JSON.stringify([model.provider, model.id])}
            checked={sameModel(selection, model)}
            description={model.provider}
            onClick={() => onSelect(model)}
          >
            {model.name}
          </PopoverOption>
        ))}
        {loading ? (
          <p role="status" className="p-3 text-sm text-tertiary">
            {t`Loading Pi models…`}
          </p>
        ) : null}
        {error ? (
          <div className="flex items-center justify-between gap-2 p-3 text-sm">
            <p role="status">{t`Could not load Pi models`}</p>
            <Button className="h-8 px-3" onClick={onRetry}>
              {t`Retry`}
            </Button>
          </div>
        ) : !loading && !matches.length ? (
          <p role="status" className="p-3 text-sm text-tertiary">
            {terms.length ? t`No matching models` : t`Configure model credentials in Pi first`}
          </p>
        ) : null}
      </div>
    </div>
  );
}
