import type { Message } from "@pi-desktop/protocol";

type Change = (message: Message) => Message;
type Updates = Map<string, Change[]>;

// Resolve against the latest snapshot at flush time. Replaying changes in
// arrival order keeps offsets valid across content replacements and retries.
export function createMessageBatch(commit: (threadId: string, updates: Updates) => void) {
  const pending = new Map<string, Updates>();
  let frame: number | undefined;
  function flush() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    for (const [threadId, updates] of pending) {
      commit(threadId, updates);
    }
    pending.clear();
  }
  function enqueue(threadId: string, id: string, change: Change) {
    const updates = pending.get(threadId) ?? new Map<string, Change[]>();
    const changes = updates.get(id) ?? [];
    changes.push(change);
    updates.set(id, changes);
    pending.set(threadId, updates);
    if (document.hidden) flush();
    else frame ??= requestAnimationFrame(flush);
  }
  return { enqueue, flush };
}
