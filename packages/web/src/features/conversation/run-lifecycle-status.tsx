import { useLingui } from "@lingui/react/macro";
import type { ChatLifecycle } from "@pi-desktop/protocol";
import { InlineNotice } from "@pi-desktop/ui/components/inline-notice";
import { ReasoningRow } from "@pi-desktop/ui/components/reasoning-row";
import type { LiveMessageStatus } from "./live-message-status";

export function RunLifecycleStatus({
  lifecycle,
  streaming,
  liveStatus,
}: {
  lifecycle?: ChatLifecycle;
  streaming: boolean;
  liveStatus?: LiveMessageStatus;
}) {
  const { t } = useLingui();
  const { compaction, model } = lifecycle ?? {};
  if (!streaming) {
    if (model?.reason === "length") {
      return <InlineNotice className="text-sm">{t`The response reached the output limit.`}</InlineNotice>;
    }
    if (compaction?.status === "failed") {
      return <InlineNotice className="text-sm">{t`Context compaction failed.`}</InlineNotice>;
    }
    return null;
  }
  let label: string | undefined;
  if (liveStatus?.kind === "stopping") label = t`Stopping…`;
  else if (liveStatus?.kind === "retrying-summary") {
    label = t`Retrying summary (${liveStatus.attempt}/${liveStatus.maxAttempts})…`;
  } else if (liveStatus?.kind === "compacting") label = t`Compacting context…`;
  else if (liveStatus?.kind === "retrying-response") {
    label = t`Retrying response (${liveStatus.attempt}/${liveStatus.maxAttempts})…`;
  } else if (liveStatus?.kind === "settling") label = t`Finishing response…`;
  else if (liveStatus?.kind === "preparing-tools") label = t`Preparing tool calls…`;
  else if (liveStatus?.kind === "waiting") label = t`Waiting for a response…`;
  return label ? <ReasoningRow label={label} running /> : null;
}
