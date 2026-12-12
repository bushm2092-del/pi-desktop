import type { ReactNode } from "react";

/** 展开后的明细列表：左侧一条竖线把思考和每次调用串成时间线，批次和脚本调用共用。 */
export function ActivityTimeline({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      className="relative mt-3 flex min-w-0 flex-col gap-3 ps-6 before:pointer-events-none before:absolute before:inset-y-0 before:start-2 before:w-px before:border-s before:border-default"
      role="group"
      aria-label={label}
    >
      {children}
    </div>
  );
}
