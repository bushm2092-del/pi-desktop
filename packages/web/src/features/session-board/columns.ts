import { useLingui } from "@lingui/react/macro";
import { boardColumnSchema } from "@pi-desktop/protocol";
import { CircleCheck, CircleDashed, CirclePause, CirclePlay, CircleHelp } from "lucide-react";

export const columns = boardColumnSchema.options;
export function useColumns() {
  const { t } = useLingui();
  return {
    todo: { label: t`To do`, Icon: CircleDashed, tint: "var(--color-text-warning)" },
    doing: { label: t`In progress`, Icon: CirclePlay, tint: "var(--color-text-info)" },
    review: { label: t`Needs review`, Icon: CircleHelp, tint: "var(--purple-500)" },
    done: { label: t`Done`, Icon: CircleCheck, tint: "var(--color-text-success)" },
    paused: { label: t`On hold`, Icon: CirclePause, tint: "var(--color-text-secondary)" },
  };
}
