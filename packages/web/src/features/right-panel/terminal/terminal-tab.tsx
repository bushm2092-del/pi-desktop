import { useLingui } from "@lingui/react/macro";
import "@xterm/xterm/css/xterm.css";
import { useEffect, useRef } from "react";
import { Button } from "@pi-desktop/ui/components/button";
import type { TerminalTab as TerminalTabState } from "../store";
import { useTerminal } from "./use-terminal";

interface TerminalTabProps {
  tab: TerminalTabState;
  /** 当前是否可见：切回来时聚焦输入。 */
  active: boolean;
}

export function TerminalTab({ tab, active }: TerminalTabProps) {
  const { t } = useLingui();
  const container = useRef<HTMLDivElement>(null);
  const { status, restart, focus } = useTerminal({
    projectId: tab.projectId,
    threadId: tab.threadId,
    container,
  });

  useEffect(() => {
    if (active) focus();
  }, [active, focus, status]);

  return (
    <div className="relative size-full bg-surface" data-terminal-status={status}>
      <div ref={container} className="size-full px-3 py-2" aria-label={t`${tab.title} terminal`} />
      {status === "exited" || status === "failed" ? (
        <div className="absolute inset-x-0 bottom-3 flex justify-center">
          <Button size="sm" onClick={restart}>
            {t`Restart terminal`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
