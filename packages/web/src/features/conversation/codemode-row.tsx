import { useLingui } from "@lingui/react/macro";
import { plural } from "@lingui/core/macro";
import type { ReactNode } from "react";
import type { ToolActivity } from "@pi-desktop/protocol";
import { ActivityRow } from "@pi-desktop/ui/components/activity-row";
import { ActivityTimeline } from "./activity-timeline";
import { toolActivitySummary } from "./activity-summary";
import { CodemodeIcon } from "./tool-icons";

/** 一次 codemode 脚本：收起时一行摘要，展开后脚本发起的调用按时间线逐行显示，没有调用时显示脚本输出。 */
export function CodemodeRow({
  tool,
  calls,
  callCount,
}: {
  tool: ToolActivity;
  calls?: ReactNode;
  callCount: number;
}) {
  const { t, i18n } = useLingui();
  const count = callCount ? t`${plural(callCount, { one: "# call", other: "# calls" })}` : null;
  const summary = [toolActivitySummary(tool, i18n), count].filter(Boolean).join(" · ");
  return (
    <ActivityRow icon={<CodemodeIcon />} summary={summary} running={tool.status === "running"}>
      {calls ? (
        <ActivityTimeline label={t`Script calls`}>{calls}</ActivityTimeline>
      ) : tool.output ? (
        <div className="mt-3 rounded-lg border border-subtle bg-surface-secondary p-2">
          <pre
            tabIndex={0}
            className="max-h-60 overflow-auto rounded-sm font-mono text-sm break-words whitespace-pre-wrap text-default focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {tool.output}
          </pre>
        </div>
      ) : undefined}
    </ActivityRow>
  );
}
