import { useLingui } from "@lingui/react/macro";
import { thinkingLevelSchema, type ModelConfiguration, type ThinkingLevel } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { Select } from "@pi-desktop/ui/components/select";
import { Trash2 } from "lucide-react";
import { Switch } from "../settings-controls";
import { ProviderInput } from "./provider-ui";

type ThinkingMap = NonNullable<ModelConfiguration["thinkingLevelMap"]>;
const defaultLevels: ThinkingLevel[] = ["off", "minimal", "low", "medium", "high"];

export function ReasoningLevelEditor({
  enabled,
  map,
  onToggle,
  onChange,
}: {
  enabled: boolean;
  map: ThinkingMap | undefined;
  onToggle: (enabled: boolean) => void;
  onChange: (map: ThinkingMap) => void;
}) {
  const { t } = useLingui();
  const levels = thinkingLevelSchema.options;
  const active = levels.filter((level) =>
    map?.[level] === undefined ? defaultLevels.includes(level) : map[level] !== null,
  );
  const inactive = levels.filter((level) => !active.includes(level));

  function update(level: ThinkingLevel, value: string | null) {
    onChange({ ...map, [level]: value });
  }

  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="sr-only">{t`Reasoning levels`}</legend>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-default">{t`Reasoning levels`}</span>
        <Switch checked={enabled} onChange={onToggle} label={t`Reasoning levels`} size="compact" />
      </div>
      {enabled && (
        <>
          <p className="text-xs text-secondary">{t`Map Pi’s levels to the values your API expects. Blank values use Pi’s default.`}</p>
          {active.map((level) => (
            <div
              key={level}
              className="grid grid-cols-[minmax(3rem,1fr)_minmax(0,3fr)_auto] items-center gap-2"
            >
              <span className="text-sm text-default">{level}</span>
              <ProviderInput
                aria-label={t`API value for ${level}`}
                value={map?.[level] ?? ""}
                placeholder={level === "off" ? t`Provider default` : level}
                onChange={(event) => update(level, event.target.value)}
              />
              <Button
                size="xs"
                uniform
                variant="ghost"
                aria-label={t`Remove level ${level}`}
                onClick={() => update(level, null)}
              >
                <Trash2 size={15} />
              </Button>
            </div>
          ))}
          {inactive.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label={t`Add level`}
                placeholder={t`Add level`}
                className="w-auto min-w-32"
                value=""
                onValueChange={(value) => {
                  const level = thinkingLevelSchema.parse(value);
                  update(level, level === "off" ? "" : level);
                }}
                options={inactive.map((level) => ({ value: level, label: level }))}
              />
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}
