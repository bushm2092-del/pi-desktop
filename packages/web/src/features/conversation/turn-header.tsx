import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import type { Message } from "@pi-desktop/protocol";
import { TurnDisclosure } from "@pi-desktop/ui/components/turn-disclosure";
import { useEffect, useState } from "react";
import { formatDuration } from "./format-time";

interface TurnHeaderProps extends Pick<Message, "status" | "createdAt" | "finishedAt"> {
  hasActivity: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const plain = "text-size-chat tabular-nums text-tertiary";

function LiveTurnClock({ createdAt }: { createdAt: number }) {
  const { t, i18n } = useLingui();
  const [elapsed, setElapsed] = useState(() => Date.now() - createdAt);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      const time = Math.max(0, Date.now() - createdAt);
      setElapsed(time);
      const interval = time < 1000 ? 100 : 1000;
      timer = setTimeout(tick, interval - (time % interval));
    }
    tick();
    return () => clearTimeout(timer);
  }, [createdAt]);
  return (
    <span className={plain}>
      {t`Activity`} {formatDuration(elapsed, i18n.locale)}
    </span>
  );
}

/** 生成中持续计时，结束后显示用时，有中间活动时可展开。 */
export function TurnHeader({
  status,
  createdAt,
  finishedAt,
  hasActivity,
  open,
  onOpenChange,
}: TurnHeaderProps) {
  const { t, i18n } = useLingui();
  const elapsed = (finishedAt ?? createdAt) - createdAt;
  if (status === "streaming") return <LiveTurnClock createdAt={createdAt} />;
  if (status === "stopped") {
    const seconds = Math.max(1, Math.round(elapsed / 1000));
    return (
      <span
        className={plain}
      >{t`You stopped after ${plural(seconds, { one: "# second", other: "# seconds" })}`}</span>
    );
  }
  if (status === "done") {
    const label =
      finishedAt === undefined ? t`Activity` : t`Elapsed: ${formatDuration(elapsed, i18n.locale)}`;
    if (hasActivity) {
      return (
        <TurnDisclosure open={open} onOpenChange={onOpenChange}>
          {label}
        </TurnDisclosure>
      );
    }
    if (finishedAt !== undefined) return <span className={plain}>{label}</span>;
  }
  return null;
}
