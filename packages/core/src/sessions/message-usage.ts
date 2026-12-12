import type { Usage } from "@earendil-works/pi-ai";
import { messageUsageSchema, type MessageUsage } from "@pi-desktop/protocol";

export function addMessageUsage(previous: MessageUsage | undefined, usage: Usage | undefined) {
  // Pi initializes usage to zero even when the provider never reports it.
  if (!usage) return previous;
  const total = usage.totalTokens || usage.input + usage.output + usage.cacheRead + usage.cacheWrite;
  if (!(total > 0)) return previous;
  const combined = messageUsageSchema.safeParse({
    calls: (previous?.calls ?? 0) + 1,
    input: (previous?.input ?? 0) + usage.input,
    output: (previous?.output ?? 0) + usage.output,
    cacheRead: (previous?.cacheRead ?? 0) + usage.cacheRead,
    cacheWrite: (previous?.cacheWrite ?? 0) + usage.cacheWrite,
    reasoning:
      usage.reasoning === undefined || (previous && previous.reasoning === undefined)
        ? undefined
        : (previous?.reasoning ?? 0) + usage.reasoning,
    total: (previous?.total ?? 0) + total,
  });
  return combined.success ? combined.data : previous;
}
