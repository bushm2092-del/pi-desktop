import { cn } from "@pi-desktop/ui/lib/utils";
import { AgentControlBar } from "./agent-control-bar";
import { AgentCursor } from "./agent-cursor";
import { useAgentControl } from "./use-agent-control";

/**
 * 盖在页面上的 Agent 反馈：边缘光晕、光标和底部控制条。
 * 生命周期跟随 Agent 的任务：开始操作后一直显示，任务结束或用户接管时淡出，不随单次操作闪烁。
 */
export function AgentOverlay({ tabId, threadId }: { tabId: string; threadId: string }) {
  const control = useAgentControl(tabId, threadId);
  const working = control.mode === "agent";
  return (
    <>
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-10 shadow-[inset_0_0_28px_4px_color-mix(in_srgb,var(--color-text-info)_40%,transparent)] transition-opacity duration-300 motion-reduce:transition-none",
          working ? "opacity-100" : "opacity-0",
        )}
      />
      <AgentCursor tabId={tabId} visible={working} />
      <AgentControlBar threadId={threadId} control={control} />
    </>
  );
}
