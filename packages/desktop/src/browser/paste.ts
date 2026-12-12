import { randomUUID } from "node:crypto";
import { ClipboardItem, clipboard } from "electron";
import type { Page } from "playwright";

let pending: Promise<unknown> = Promise.resolve();

/** The clipboard is shared by every window. Restore only while our own entry is still present. */
export function paste(page: Page, content: string | { text: string; html?: string }, signal: AbortSignal) {
  const next = pending.then(async () => {
    signal.throwIfAborted();
    const saved: ClipboardItem[] = [];
    for (const item of await clipboard.read()) {
      const entries = await Promise.all(
        item.types.map(async (type) => [type, await item.getType(type)] as const),
      );
      saved.push(new ClipboardItem(Object.fromEntries(entries)));
    }
    const fields = typeof content === "string" ? { text: content } : content;
    const marker = "application/x-pi-paste-" + randomUUID();
    signal.throwIfAborted();
    await clipboard.write([
      new ClipboardItem({
        "text/plain": fields.text,
        ...(fields.html === undefined ? {} : { "text/html": fields.html }),
        [marker]: "1",
      }),
    ]);
    try {
      signal.throwIfAborted();
      await page.keyboard.press("ControlOrMeta+V");
    } finally {
      if (await clipboard.has(marker)) {
        if (saved.length) await clipboard.write(saved);
        else clipboard.clear();
      }
    }
  });
  pending = next.catch(() => {});
  return next;
}
