import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { cn } from "@pi-desktop/ui/lib/utils";
import { ChevronDown, GripVertical, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import type { ModelDraft } from "./model-draft";
import { ProviderField, ProviderInput } from "./provider-ui";
import { ReasoningLevelEditor } from "./reasoning-level-editor";

type Patch = Partial<Omit<ModelDraft, "key" | "previousId">>;

export function ProviderModelRow({
  model,
  position,
  onChange,
  onRemove,
  onMove,
  dragged,
  onDrag,
  onDrop,
}: {
  model: ModelDraft;
  position: number;
  onChange: (patch: Patch) => void;
  onRemove?: () => void;
  onMove?: (direction: -1 | 1) => void;
  dragged?: string;
  onDrag?: (key?: string) => void;
  onDrop?: () => void;
}) {
  const { t } = useLingui();
  const [expanded, setExpanded] = useState(false);
  const detail = useId();
  const modalities = model.input ?? ["text"];
  const inputNames = { text: t`Text`, image: t`Image` };

  return (
    <li
      className={cn(
        "min-w-0 rounded-lg border border-default bg-surface",
        dragged === model.key && "opacity-60",
      )}
      onDragOver={(event) => {
        if (dragged && dragged !== model.key) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!dragged) return;
        event.preventDefault();
        onDrop?.();
      }}
    >
      <div
        className={cn(
          "grid min-w-0 items-center gap-1.5 p-2",
          onRemove
            ? "grid-cols-[auto_minmax(0,3fr)_minmax(0,2fr)_auto_auto]"
            : "grid-cols-[minmax(0,3fr)_minmax(0,2fr)_auto]",
        )}
      >
        {onDrag && onMove && (
          <Button
            size="xs"
            uniform
            variant="ghost"
            className="cursor-grab active:cursor-grabbing"
            draggable
            aria-label={t`Reorder model ${position} with the arrow keys`}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", "");
              onDrag(model.key);
            }}
            onDragEnd={() => onDrag()}
            onKeyDown={(event) => {
              if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
              event.preventDefault();
              onMove(event.key === "ArrowUp" ? -1 : 1);
            }}
          >
            <GripVertical size={15} />
          </Button>
        )}
        <ProviderInput
          aria-label={t`Model ID for row ${position}`}
          placeholder={t`Model ID`}
          value={model.id}
          readOnly={!onRemove}
          maxLength={256}
          onChange={(event) => onChange({ id: event.target.value })}
          required
        />
        <ProviderInput
          aria-label={t`Model name for row ${position}`}
          placeholder={t`Display name`}
          value={model.name}
          maxLength={128}
          onChange={(event) => onChange({ name: event.target.value })}
        />
        <Button
          size="xs"
          uniform
          variant="ghost"
          aria-label={t`Model settings for row ${position}`}
          aria-controls={detail}
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronDown size={15} className={cn(expanded && "rotate-180")} />
        </Button>
        {onRemove && (
          <Button
            size="xs"
            uniform
            variant="ghost"
            aria-label={t`Remove model row ${position}`}
            onClick={onRemove}
          >
            <Trash2 size={15} />
          </Button>
        )}
      </div>
      {expanded && (
        <div id={detail} className="grid min-w-0 gap-4 border-t border-subtle p-3">
          <div className="grid min-w-0 grid-cols-2 gap-2">
            <ProviderField label={t`Context window`}>
              <ProviderInput
                value={model.contextWindow}
                placeholder="128K"
                maxLength={16}
                onChange={(event) => onChange({ contextWindow: event.target.value })}
              />
            </ProviderField>
            <ProviderField label={t`Max output tokens`}>
              <ProviderInput
                value={model.maxTokens}
                placeholder="16384"
                maxLength={16}
                onChange={(event) => onChange({ maxTokens: event.target.value })}
              />
            </ProviderField>
          </div>
          <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
            <legend className="mb-1 text-sm font-semibold text-default">{t`Input types`}</legend>
            {(["text", "image"] as const).map((type) => (
              <label key={type} className="flex items-center gap-2 text-sm text-default">
                <input
                  type="checkbox"
                  className="size-4 shrink-0 appearance-auto accent-(--color-text) focus-visible:outline-ring"
                  checked={modalities.includes(type)}
                  onChange={(event) =>
                    onChange({
                      input: event.target.checked
                        ? [...modalities, type]
                        : modalities.filter((item) => item !== type),
                    })
                  }
                />
                {inputNames[type]}
              </label>
            ))}
          </fieldset>
          <ReasoningLevelEditor
            enabled={model.reasoning ?? false}
            map={model.thinkingLevelMap}
            onToggle={(reasoning) => onChange({ reasoning })}
            onChange={(thinkingLevelMap) => onChange({ thinkingLevelMap })}
          />
        </div>
      )}
    </li>
  );
}
