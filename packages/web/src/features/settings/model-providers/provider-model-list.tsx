import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { Plus } from "lucide-react";
import { useState } from "react";
import { modelDraft, type ModelDraft } from "./model-draft";
import { ProviderModelRow } from "./provider-model-row";
import { ProviderModelScroll } from "./provider-ui";

export function ProviderModelList({
  models,
  onChange,
  onDiscover,
  discovering,
  discoveryDisabled,
}: {
  models: ModelDraft[];
  onChange: (models: ModelDraft[]) => void;
  onDiscover: () => void;
  discovering: boolean;
  discoveryDisabled: boolean;
}) {
  const { t } = useLingui();
  const [dragged, setDragged] = useState<string>();

  function move(from: number, to: number) {
    if (from < 0 || to < 0 || to >= models.length || from === to) return;
    const next = [...models];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    onChange(next);
  }

  return (
    <section className="grid min-w-0 gap-2.5 border-t border-subtle pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-emphasis">{t`Model catalog`}</h4>
        <Button size="md" variant="outline" onClick={onDiscover} disabled={discoveryDisabled || discovering}>
          {discovering ? t`Fetching models…` : t`Fetch available models`}
        </Button>
      </div>
      <ProviderModelScroll>
        {models.map((model, index) => (
          <ProviderModelRow
            key={model.key}
            model={model}
            position={index + 1}
            onChange={(patch) =>
              onChange(models.map((item) => (item.key === model.key ? { ...item, ...patch } : item)))
            }
            onRemove={() => onChange(models.filter((item) => item.key !== model.key))}
            onMove={(direction) => move(index, index + direction)}
            dragged={dragged}
            onDrag={setDragged}
            onDrop={() => {
              move(
                models.findIndex(({ key }) => key === dragged),
                index,
              );
              setDragged(undefined);
            }}
          />
        ))}
      </ProviderModelScroll>
      <Button
        className="justify-self-start"
        size="md"
        variant="outline"
        disabled={models.length >= 512}
        onClick={() => onChange([...models, modelDraft()])}
      >
        <Plus size={16} /> {t`Add model`}
      </Button>
    </section>
  );
}
