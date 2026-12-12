import { PiComponents } from "./pi-components.js";
import { loadUiServices } from "./pi-sdk.js";
import { randomUUID } from "node:crypto";
import { stripVTControlCharacters } from "node:util";
import type { AgentSession, ExtensionUIContext, ExtensionUIDialogOptions } from "@earendil-works/pi-coding-agent";
import type { ExtensionDialog, ExtensionState, MethodParams, NotificationParams } from "@pi-desktop/protocol";

type Answer = MethodParams<"extensions.respond">["value"];
type Pending = { expiresAt?: number; id: string; dialog: ExtensionDialog; finish(value: Answer): void };
export type Audience = "desktop" | "web" | "remote";

export interface ExtensionEvents {
  changed(audience: Audience): void;
  notify(audience: Audience, notice: NotificationParams<"extensions.notify">): void;
}

export class ExtensionUI {
  private readonly queue = new Map<string, Pending>();
  private readonly statuses = new Map<string, string>();
  components?: PiComponents;
  private working?: string;
  private closed = false;

  constructor(
    readonly threadId: string,
    readonly audience: Audience,
    private readonly events: ExtensionEvents,
  ) {}

  private changed() {
    this.events.changed(this.audience);
  }

  get snapshot(): ExtensionState {
    const first = this.queue.values().next().value;
    const view = this.components?.snapshot ?? {
      columns: 80,
      header: [],
      footer: [],
      above: [],
      below: [],
      workingVisible: true,
    };
    return {
      ...view,
      threadId: this.threadId,
      pending: first && { id: first.id, dialog: first.dialog, expiresAt: first.expiresAt },
      status: [...this.statuses.values()],
      working: this.working,
    };
  }

  respond(id: string, value: Answer) {
    const first = this.queue.values().next().value;
    if (!first || first.id !== id) return false;
    const { dialog } = first;
    if (value !== null) {
      if (dialog.kind === "confirm" ? typeof value !== "boolean" : typeof value !== "string") return false;
      if (dialog.kind === "select" && !dialog.options.includes(String(value))) return false;
    }
    first.finish(value);
    return true;
  }

  private ask(dialog: ExtensionDialog, options?: ExtensionUIDialogOptions) {
    const { signal, timeout } = options ?? {};
    if (this.closed || signal?.aborted) return Promise.resolve(null);
    const id = randomUUID();
    return new Promise<Answer>((resolve) => {
      const abort = () => finish(null);
      const timer = timeout ? setTimeout(abort, timeout).unref() : undefined;
      const finish = (value: Answer) => {
        if (!this.queue.delete(id)) return;
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        resolve(value);
        this.changed();
      };
      signal?.addEventListener("abort", abort, { once: true });
      this.queue.set(id, { id, dialog, finish, expiresAt: timeout ? Date.now() + timeout : undefined });
      this.changed();
    });
  }

  async bind(session: AgentSession): Promise<ExtensionUIContext> {
    const services = await loadUiServices(session);
    const components = new PiComponents(
      services,
      () => this.changed(),
      (error) => {
        if (!this.closed)
          this.events.notify(this.audience, { threadId: this.threadId, message: String(error), level: "error" });
      },
    );
    this.components = components;
    if (this.closed) components.close();
    const text = async (dialog: ExtensionDialog, options?: ExtensionUIDialogOptions) => {
      const value = await this.ask(dialog, options);
      return typeof value === "string" ? value : undefined;
    };
    return {
      ...components.hooks(this.statuses),
      select: (title, options, opts) => text({ kind: "select", title, options: [...options] }, opts),
      confirm: async (title, message, opts) => (await this.ask({ kind: "confirm", title, message }, opts)) === true,
      input: (title, placeholder, opts) => text({ kind: "input", title, placeholder }, opts),
      editor: (title, prefill) => text({ kind: "editor", title, prefill }),
      notify: (message, level = "info") => {
        if (!this.closed)
          this.events.notify(this.audience, {
            threadId: this.threadId,
            message: stripVTControlCharacters(message),
            level,
          });
      },
      setStatus: (key, value) => {
        if (value === undefined) this.statuses.delete(key);
        else this.statuses.set(key, stripVTControlCharacters(value));
        components.status(key, value);
        this.changed();
      },
      setWorkingMessage: (message) => {
        this.working = message && stripVTControlCharacters(message);
        this.changed();
      },
    };
  }

  cancel() {
    this.components?.cancel();
    for (const item of this.queue.values()) item.finish(null);
  }

  clear() {
    this.cancel();
    this.statuses.clear();
    this.components?.close();
    this.components = undefined;
    this.working = undefined;
    this.changed();
  }

  close() {
    this.closed = true;
    this.clear();
  }
}
