import { useLingui } from "@lingui/react/macro";
import type { MessageUsage } from "@pi-desktop/protocol";

interface UsageDetailsProps extends Partial<MessageUsage> {
  contextTokens?: number | null;
  contextWindow?: number | null;
  cacheHitRate?: number | null;
  compactionCount?: number;
}

export function UsageDetails({
  calls,
  input,
  output,
  cacheRead,
  cacheWrite,
  reasoning,
  total,
  contextTokens,
  contextWindow,
  cacheHitRate,
  compactionCount,
}: UsageDetailsProps) {
  const { t, i18n } = useLingui();
  const number = new Intl.NumberFormat(i18n.locale);
  const percent = new Intl.NumberFormat(i18n.locale, { style: "percent", maximumFractionDigits: 1 });
  const value = (count: number | null | undefined) => (count == null ? "—" : number.format(count));
  const contextRatio = contextTokens != null && contextWindow ? contextTokens / contextWindow : null;
  const rows = [
    [
      t`Context usage`,
      contextTokens !== undefined || contextWindow !== undefined
        ? `${value(contextTokens)} / ${value(contextWindow)}${contextRatio == null ? "" : ` (${percent.format(contextRatio)})`}`
        : undefined,
    ],
    [t`Total tokens`, total == null ? undefined : number.format(total)],
    [t`Uncached input`, input == null ? undefined : number.format(input)],
    [t`Output tokens`, output == null ? undefined : number.format(output)],
    [t`Reasoning (included in output)`, reasoning == null ? undefined : number.format(reasoning)],
    [t`Cache read`, cacheRead == null ? undefined : number.format(cacheRead)],
    [t`Cache write`, cacheWrite == null ? undefined : number.format(cacheWrite)],
    [t`Cache hit rate`, cacheHitRate == null ? undefined : percent.format(cacheHitRate)],
    [t`Recorded model calls`, calls == null ? undefined : number.format(calls)],
    [t`Compactions`, compactionCount == null ? undefined : number.format(compactionCount)],
  ];

  return (
    <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 text-xs font-normal tabular-nums">
      {rows.map(([label, detail]) =>
        detail === undefined ? null : (
          <div key={label} className="contents">
            <dt>{label}</dt>
            <dd className="text-end">{detail}</dd>
          </div>
        ),
      )}
    </dl>
  );
}
