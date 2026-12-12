import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import type { ThinkingLevel } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { StepSlider } from "@pi-desktop/ui/components/step-slider";
import { effortLabel } from "../models";

interface EffortControlsProps {
  levels: ThinkingLevel[];
  effort: ThinkingLevel | null;
  onChange: (effort: ThinkingLevel | null) => void;
  saving?: boolean;
}

export function EffortControls({ levels, effort, onChange, saving }: EffortControlsProps) {
  const { t, i18n } = useLingui();
  const [preview, setPreview] = useState<ThinkingLevel>();
  const current = preview ?? effort;
  const index = current ? levels.indexOf(current) : -1;
  const label = t`Reasoning effort`;
  const automatic = t`Automatic`;
  const valueText = index < 0 ? automatic : i18n._(effortLabel[levels[index]]);

  return (
    <div className="mt-1 flex shrink-0 flex-col gap-1.5 border-t border-subtle px-2 pt-2 pb-1">
      <div className="flex justify-between gap-2 text-xs text-tertiary">
        <span>{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-default">{valueText}</span>
          {index >= 0 ? (
            <Button
              className="h-auto px-1 py-0 text-xs"
              disabled={saving}
              onClick={() => onChange(null)}
            >
              {automatic}
            </Button>
          ) : null}
        </div>
      </div>
      <StepSlider
        label={label}
        steps={levels.length}
        value={index < 0 ? null : index}
        valueText={valueText}
        disabled={saving}
        onChange={(next) => setPreview(levels[next])}
        onCommit={(next) => {
          setPreview(undefined);
          onChange(levels[next]);
        }}
      />
      <div aria-hidden="true" className="flex justify-between gap-1 text-xs text-tertiary">
        {levels.map((level) => (
          <span key={level}>{i18n._(effortLabel[level])}</span>
        ))}
      </div>
    </div>
  );
}
