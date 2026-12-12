import { StepSlider } from "@pi-desktop/ui/components/step-slider";
import { Example } from "@ui-docs/example";
import { useState } from "react";

const levels = ["关闭", "低", "中", "高"];

export default function StepSliderExample() {
  const [value, setValue] = useState<number | null>(2);
  return (
    <Example>
      <div className="flex w-72 flex-col gap-2">
        <StepSlider
          steps={levels.length}
          value={value}
          onChange={setValue}
          label="推理强度"
          valueText={value === null ? undefined : levels[value]}
        />
        <p className="text-sm text-secondary">{value === null ? "未选择" : levels[value]}</p>
      </div>
    </Example>
  );
}
