import { useLingui } from "@lingui/react/macro";
import type { PackageKind } from "@pi-desktop/protocol";
export function useKindLabels(): Record<PackageKind, string> {
  const { t } = useLingui();
  return { extension: t`Extensions`, skill: t`Skills`, theme: t`Themes`, prompt: t`Prompt templates` };
}
