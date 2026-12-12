import { useLingui } from "@lingui/react/macro";
import { desktopBrowser } from "@pi-desktop/browser";
import { toast } from "@pi-desktop/ui/components/toast";
import { cn } from "@pi-desktop/ui/lib/utils";
import type { ReactNode } from "react";
import { useSendMessage, useStopChat } from "@/features/conversation/messages";
import { useThreads } from "@/features/threads/queries";
import type { useAgentControl } from "./use-agent-control";

const buttonClass =
  "no-drag cursor-interaction rounded-full px-3 py-1.5 text-xs/4 font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50";
const subtleButton =
  "bg-(--color-background-neutral-solid-hover) hover:bg-(--color-background-neutral-solid-hover)/70";

function Bar({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div
      role="status"
      className="pointer-events-auto absolute bottom-5 start-1/2 z-20 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-full bg-(--color-background-neutral-solid) py-2 ps-5 pe-2 text-(--color-text-neutral-solid) shadow-xl ring-1 ring-white/10 rtl:translate-x-1/2"
    >
      <div className="min-w-0 pe-1">
        <div className="max-w-44 truncate text-sm/4 font-medium">{title}</div>
        <div className="max-w-44 truncate text-xs/4 text-(--color-text-info)">{subtitle}</div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">{children}</div>
    </div>
  );
}

/** 页面底部的控制条：Agent 工作时可接管或终止任务，用户接管后可交还给 Agent。 */
export function AgentControlBar({
  threadId,
  control: { mode, browserId, reason },
}: {
  threadId: string;
  control: ReturnType<typeof useAgentControl>;
}) {
  const { t } = useLingui();
  const bridge = desktopBrowser()?.automation;
  const stop = useStopChat();
  const send = useSendMessage();
  const thread = useThreads().data?.find((thread) => thread.id === threadId);
  const title = thread?.title ?? "";
  if (!bridge || !browserId || mode === "off") return null;

  const control = (action: "take" | "resume") =>
    void bridge.control(threadId, action, browserId).then(async () => {
      if (action === "resume" && thread && !thread.running && !thread.archived)
        await send.mutateAsync({threadId, text: `我已交还浏览空间 ${browserId} 的控制权，请从当前页面继续任务。`});
    }).catch(() => toast.error(t`Could not change browser control`));

  if (mode === "user") {
    return (
      <Bar
        title={t`You control the browser`}
        subtitle={reason ?? t`Agent is paused`}
      >
        <button
          type="button"
          className={cn(
            buttonClass,
            "bg-(--color-text-neutral-solid) text-(--color-background-neutral-solid) hover:opacity-85",
          )}
          onClick={() => control("resume")}
        >
          {t`Return to Agent`}
        </button>
      </Bar>
    );
  }

  return (
    <Bar
      title={title}
      subtitle={t`Agent is in control`}
    >
      <button type="button" className={cn(buttonClass, subtleButton)} onClick={() => control("take")}>
        {t`Take over`}
      </button>
      <button
        type="button"
        className={cn(buttonClass, subtleButton, "text-(--color-text-danger-soft)")}
        disabled={stop.isPending}
        onClick={() => stop.mutate(threadId)}
      >
        {t`Stop task`}
      </button>
    </Bar>
  );
}
