import { cn } from "../../lib/utils";

interface TimeSeparatorProps {
  /** 日期部分，例如「今天」「星期五」，以中等字重显示。 */
  day: string;
  /** 时间部分，例如「0:59」。 */
  time: string;
  /** 完整时间，作为无障碍标签。 */
  dateTime?: string;
  className?: string;
}

/** 对话流里居中的时间分隔：日期加粗，时间常规。 */
function TimeSeparator({ day, time, dateTime, className }: TimeSeparatorProps) {
  return (
    <div
      role="separator"
      aria-label={`${day} ${time}`}
      className={cn("flex justify-center py-4", className)}
    >
      <time className="text-sm leading-5 font-normal text-tertiary select-none" dateTime={dateTime}>
        <span className="font-medium">{day}</span> {time}
      </time>
    </div>
  );
}

export { TimeSeparator };
export type { TimeSeparatorProps };
