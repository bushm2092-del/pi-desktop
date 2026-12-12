import { cn } from "@pi-desktop/ui/lib/utils";
import { useBrowserAgentStore } from "./browser-agent-store";
import { useOperationLabels } from "./operation-labels";

const chipClass =
  "rounded-full bg-(--color-surface-elevated-secondary) px-2.5 py-1 text-xs/4 whitespace-nowrap text-default shadow-md ring-[0.5px] ring-(--color-border)";

/** 盖在页面上的 Agent 光标和动作文字；只显示，不拦截任何鼠标事件。 */
export function AgentCursor({ tabId, visible }: { tabId: string; visible: boolean }) {
  const cursor = useBrowserAgentStore((state) => state.cursors.get(tabId));
  const labels = useOperationLabels();
  if (!cursor) return null;
  const { point, operation, pressed, active } = cursor;
  const label = labels[operation];
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-300 motion-reduce:transition-none",
        visible ? "opacity-100" : "opacity-0",
      )}
    >
      {point ? (
        <div
          className="absolute start-0 top-0 transition-transform duration-200 ease-out motion-reduce:transition-none"
          style={{ transform: `translate(${point.x}px, ${point.y}px)` }}
        >
          <svg
            width={16}
            height={16}
            viewBox="0 0 16 16"
            className={cn(
              "origin-top-left text-black drop-shadow-md transition-transform duration-100",
              pressed && "scale-85",
            )}
          >
            <path
              d="M2.5 1.5 13 6.1 8.4 7.9 6.6 12.5Z"
              fill="currentColor"
              stroke="white"
              strokeWidth={1}
              strokeLinejoin="round"
            />
          </svg>
          <span className={cn(chipClass, "absolute start-4 top-4")}>{label}</span>
        </div>
      ) : active ? (
        <span className={cn(chipClass, "absolute bottom-3 start-1/2 -translate-x-1/2 rtl:translate-x-1/2")}>
          {label}
        </span>
      ) : null}
    </div>
  );
}
