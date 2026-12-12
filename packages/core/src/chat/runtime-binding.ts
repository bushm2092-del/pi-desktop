import type { AgentSession, AgentSessionRuntime, SessionManager } from "@earendil-works/pi-coding-agent";
import type { BuiltinPluginOptions } from "@pi-desktop/plugins";
import type { ExtensionUI } from "../extensions/ui.js";
import type { SessionRecord } from "../repository.js";
import type { Sessions } from "../sessions/sessions.js";
import type { ChatHost } from "./thread-runtimes.js";

type Replacement = { cancelled: boolean; selectedText?: string };
type Operation = (file?: string, cwdOverride?: string) => Promise<Replacement>;

export interface BindingOwner {
  running(id: string): boolean;
  reserve(id: string): void;
  unlock(id: string): void;
  transfer(from: string, target: SessionRecord): Promise<ExtensionUI>;
  discard(id: string): void;
}

// Pi invalidates the outgoing session before invoking the runtime factory again.
// Keep desktop ownership aligned with the SDK even across setup and withSession.
export class RuntimeBinding {
  private target?: SessionRecord;
  private replacing = false;
  private invalidated = false;
  private rebound = false;
  private reserved?: string;

  constructor(
    public thread: SessionRecord,
    public ui: ExtensionUI,
    public host: ChatHost,
    readonly plugins: BuiltinPluginOptions,
    private readonly sessions: Sessions,
    private readonly owner: BindingOwner,
  ) {}

  didBind() {
    this.rebound = true;
  }

  settled(session: AgentSession) {
    // pi.sendUserMessage() and shortcut handlers can start a turn without chat.send.
    if (this.owner.running(this.thread.id)) return;
    const file = session.sessionManager.getSessionFile();
    if (file && this.sessions.require(this.thread.id).sessionFile !== file)
      this.sessions.update(this.thread.id, { sessionFile: file });
    this.host.changed(this.thread.id);
  }

  syncName(name?: string) {
    if (name && this.sessions.require(this.thread.id).title !== name) {
      this.sessions.update(this.thread.id, { title: name });
      this.host.changed(this.thread.id);
    }
  }

  async enter(manager: SessionManager, reason: string) {
    this.invalidated = true;
    this.rebound = false;
    const next = this.target ?? this.sessions.adopt(manager, this.thread, reason);
    if (!this.reserved && next.id !== this.thread.id) {
      this.owner.reserve(next.id);
      this.reserved = next.id;
    }
    this.ui = await this.owner.transfer(this.thread.id, next);
    this.thread = next;
    if (this.plugins.browser) this.plugins.browser.threadId = next.id;
  }

  async replace(
    runtime: AgentSessionRuntime,
    operation: Operation,
    path?: string,
    notify = true,
  ): Promise<Replacement> {
    if (this.replacing || runtime.session.isStreaming || runtime.session.isCompacting) return { cancelled: true };
    const source = this.thread;
    const destination = path === undefined ? undefined : this.sessions.sessionTarget(path);
    this.target = destination?.existing;
    this.replacing = true;
    this.invalidated = false;
    try {
      if (this.target && this.target.id !== source.id) {
        this.owner.reserve(this.target.id);
        this.reserved = this.target.id;
      }
      const result = await operation(destination?.file, this.target?.cwd);
      if (!result.cancelled) {
        this.syncName(runtime.session.sessionName);
        this.host.registered(this.thread.id);
        if (notify) this.host.replaced(source.id, this.thread.id, result.selectedText);
      }
      return { cancelled: result.cancelled };
    } catch (error) {
      if (this.invalidated) {
        if (this.rebound) {
          // withSession failed after Pi committed the switch. Keep the valid replacement.
          this.host.registered(this.thread.id);
          this.host.replaced(source.id, this.thread.id);
        } else {
          this.owner.discard(this.thread.id);
          if (
            runtime.session.sessionManager.getSessionFile() === this.thread.sessionFile &&
            this.thread.id !== source.id
          ) {
            await runtime.dispose();
          }
        }
      }
      throw error;
    } finally {
      if (this.reserved) this.owner.unlock(this.reserved);
      this.reserved = undefined;
      this.target = undefined;
      this.replacing = false;
    }
  }
}
