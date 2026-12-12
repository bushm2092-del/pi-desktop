import { EventEmitter, once } from "node:events";
import { randomUUID } from "node:crypto";
import type { BrowserPanelCommand, BrowserPanelEvent, BrowserPanelReply } from "@pi-desktop/platform/desktop";
import type { WebContents } from "electron";

export class PanelBridge {
  readonly lifetime = new AbortController();
  private readonly changes = new EventEmitter();
  private readonly pending = new Map<string, (reply: BrowserPanelReply) => void>();
  private view: { threadId: string | null; tabId: string | null } = { threadId: null, tabId: null };

  constructor(readonly renderer: WebContents) {
    renderer.once("destroyed", () => this.close());
  }

  close() {
    this.lifetime.abort(new Error("The browser panel was closed"));
  }

  setView(threadId: string | null, tabId: string | null) {
    this.view = { threadId, tabId };
    this.changes.emit("view");
  }

  visibleTab(threadId: string) {
    return this.view.threadId === threadId ? this.view.tabId : null;
  }

  isVisible(threadId: string, tabId: string) {
    return this.view.threadId === threadId && this.view.tabId === tabId;
  }

  async waitForView(threadId: string, tabId: string, signal: AbortSignal) {
    while (!this.isVisible(threadId, tabId)) {
      await once(this.changes, "view", { signal });
    }
  }

  whileVisible(threadId: string, tabId: string, action: AbortController) {
    const change = () => {
      if (!this.isVisible(threadId, tabId)) action.abort(new Error("The browser tab is no longer visible"));
    };
    this.changes.on("view", change);
    change();
    return () => this.changes.off("view", change);
  }

  async focusGuest(threadId: string, tabId: string, guest: WebContents, signal: AbortSignal) {
    if (!this.isVisible(threadId, tabId)) throw new Error("The browser tab is no longer visible");
    await this.command({ type: "focus", threadId, tabId, guestId: guest.id }, signal);
  }

  notify(event: BrowserPanelEvent) {
    if (!this.lifetime.signal.aborted && !this.renderer.isDestroyed())
      this.renderer.send("pi:browser:event", event);
  }

  reply(id: string, reply: BrowserPanelReply) {
    this.pending.get(id)?.(reply);
  }

  async command(command: BrowserPanelCommand, signal: AbortSignal) {
    signal = AbortSignal.any([signal, this.lifetime.signal, AbortSignal.timeout(10_000)]);
    signal.throwIfAborted();
    const id = randomUUID();
    const reply = await new Promise<BrowserPanelReply>((resolve, reject) => {
      const cleanup = () => {
        this.pending.delete(id);
        signal.removeEventListener("abort", cancel);
      };
      const cancel = () => {
        cleanup();
        reject(signal.reason);
      };
      signal.addEventListener("abort", cancel, { once: true });
      this.pending.set(id, (reply) => {
        cleanup();
        resolve(reply);
      });
      try {
        this.renderer.send("pi:browser:command", id, command);
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
    if (reply.error) throw new Error(reply.error);
    return reply;
  }
}
