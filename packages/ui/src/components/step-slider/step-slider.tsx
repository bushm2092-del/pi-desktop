import { Slider } from "radix-ui";
import { cn } from "../../lib/utils";

/** 滑块把手直径，刻度点要按它做内缩才能对齐把手中心。 */
const THUMB_SIZE = 28;

interface StepSliderProps {
  /** 档位数量，至少 2。 */
  steps: number;
  /** 当前档位下标；`null` 表示还没有选择，只显示灰色的起点。 */
  value: number | null;
  onChange: (index: number) => void;
  onCommit?: (index: number) => void;
  disabled?: boolean;
  label: string;
  /** 读屏用的当前档位文字。 */
  valueText?: string;
  className?: string;
}

function tickOffset(index: number, steps: number) {
  const ratio = index / (steps - 1);
  return `calc(${ratio * 100}% + ${(0.5 - ratio) * THUMB_SIZE}px)`;
}

/** 带刻度点的横向分档滑块，支持鼠标拖动和方向键。 */
function StepSlider({
  steps,
  value,
  onChange,
  onCommit = onChange,
  disabled,
  label,
  valueText,
  className,
}: StepSliderProps) {
  const unset = value === null;
  const index = value ?? 0;
  return (
    <Slider.Root
      className={cn("no-drag relative flex h-7 w-full touch-none items-center select-none", className)}
      min={0}
      max={steps - 1}
      step={1}
      value={[index]}
      disabled={disabled}
      onValueChange={([next]) => onChange(next)}
      onValueCommit={([next]) => onCommit(next)}
      data-unset={unset ? "" : undefined}
    >
      <Slider.Track className="relative h-full grow overflow-hidden rounded-full bg-(--color-background-secondary-ghost-hover)">
        {unset ? null : <Slider.Range className="absolute h-full bg-(--color-ring)" />}
        {Array.from({ length: steps }, (_, i) => (
          <span
            key={i}
            aria-hidden="true"
            data-selected={!unset && i <= index ? "" : undefined}
            style={{ left: tickOffset(i, steps) }}
            className="absolute top-1/2 size-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-(--color-text-tertiary) data-selected:bg-white/60"
          />
        ))}
      </Slider.Track>
      <Slider.Thumb
        aria-label={label}
        aria-valuetext={valueText}
        className={cn(
          "block size-7 cursor-interaction rounded-full bg-white shadow-md ring-[0.5px] ring-(--color-border) outline-none focus-visible:ring-2 focus-visible:ring-ring",
          unset && "opacity-70",
        )}
      />
    </Slider.Root>
  );
}

export { StepSlider };
export type { StepSliderProps };
