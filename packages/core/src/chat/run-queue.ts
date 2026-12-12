import type { ChatLifecycle, QueuedMessage } from "@pi-desktop/protocol";

type Slot = { prompt: string; preview?: QueuedMessage };

export class RunQueue {
  private readonly slots: Record<QueuedMessage["mode"], Slot[]> = { steer: [], followUp: [] };
  private nextId = 1;

  get snapshot(): NonNullable<ChatLifecycle["queued"]> {
    const { steer, followUp } = this.slots;
    return {
      steering: steer.length,
      followUp: followUp.length,
      messages: [...steer, ...followUp].flatMap(({ preview }) => (preview ? [preview] : [])),
    };
  }

  sync(steering: readonly string[], followUp: readonly string[]) {
    this.slots.steer = syncSlots(this.slots.steer, steering);
    this.slots.followUp = syncSlots(this.slots.followUp, followUp);
  }

  accept(mode: QueuedMessage["mode"], rawText: string, images: number) {
    const slot = this.slots[mode].at(-1);
    if (!slot || slot.preview) return;
    const prefix = /^.{1,480}/su.exec(rawText)?.[0] ?? "";
    slot.preview = {
      id: this.nextId++,
      mode,
      text: prefix.length === rawText.length ? rawText : prefix + "…",
      images,
    };
  }
}

function syncSlots(previous: Slot[], prompts: readonly string[]) {
  if (prompts.length > previous.length) {
    return [...previous, ...prompts.slice(previous.length).map((prompt) => ({ prompt }))];
  }

  // Pi removes the first matching prompt at delivery. Match from the back so identical
  // prompts still keep the preview for the one that remains queued.
  let cursor = previous.length - 1;
  const slots = prompts.map((prompt) => ({ prompt }) as Slot);
  for (let index = slots.length - 1; index >= 0; index--) {
    const prompt = slots[index].prompt;
    while (cursor >= 0 && previous[cursor].prompt !== prompt) cursor--;
    if (cursor >= 0) slots[index] = previous[cursor--];
  }
  return slots;
}
