import { EventEmitter, once } from "node:events";
import { randomUUID } from "node:crypto";
import type { BrowserControlState, BrowserOperation } from "@pi-desktop/platform/desktop";
import type { PanelBridge } from "./panel-bridge.js";

export class BrowserWorkspace {
  readonly id: string;
  private readonly changed = new EventEmitter();
  private state: BrowserControlState;
  get ownership() { return this.state.ownership; }
  private readonly issuedLabels = new Set<string>();
  private pageSequence = 0;
  readonly labels = new Map<string, string>();

  labelPage(tabId: string, as?: string) {
    const existing = this.labels.get(tabId);
    if (existing) return existing;
    let label = as;
    if (!label) {
      do { label = `p${++this.pageSequence}`; } while (this.issuedLabels.has(label));
    }
    if (this.issuedLabels.has(label)) throw new Error("Page label already used in this space");
    this.issuedLabels.add(label);
    this.labels.set(tabId, label);
    return label;
  }

  private active?: AbortController;

  constructor(
    private readonly panel: PanelBridge,
    readonly threadId: string,
    readonly name?: string,
  ) {
    this.id = randomUUID();
    this.state = { threadId, browserId: this.id, name, ownership: "agent" };
  }

  get tabId() {
    return this.state.tabId;
  }

  get userControl() {
    return this.ownership !== "agent";
  }

  private update(patch: Partial<BrowserControlState>) {
    this.state = { ...this.state, ...patch };
    this.panel.notify({ type: "state", state: this.state });
  }

  async waitForAgent(signal: AbortSignal) {
    while (this.userControl) await once(this.changed, "resume", { signal });
    signal.throwIfAborted();
  }

  take(reason?: string) {
    if (this.ownership === "user") return;
    this.interrupt();
    this.update({ ownership: "agentDelegatedToUser", reason, operation: undefined });
  }

  interrupt() {
    this.active?.abort(new Error("The user took control of the browser"));
  }

  resume() {
    if (this.ownership !== "agentDelegatedToUser") return;
    this.update({ ownership: "agent", completed: false, reason: undefined });
    this.changed.emit("resume");
  }

  finish(completed = true) {
    this.labels.clear();
    this.update({ ownership: "user", completed, operation: undefined, reason: undefined });
  }

  claim() {
    if (this.ownership !== "user") throw new Error("Only a user-owned space can be claimed");
    this.update({ ownership: "agent", completed: false, reason: undefined });
    this.changed.emit("resume");
  }

  async operate<T>(
    operation: BrowserOperation,
    tabId: string,
    title: string | undefined,
    signal: AbortSignal,
    run: (action: AbortController, signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    await this.waitForAgent(signal);
    const action = new AbortController();
    this.active = action;
    const combined = AbortSignal.any([signal, action.signal]);
    this.update({ operation, tabId, title });
    try {
      return await run(action, combined);
    } finally {
      this.active = undefined;
      this.update({ operation: undefined });
    }
  }
}
