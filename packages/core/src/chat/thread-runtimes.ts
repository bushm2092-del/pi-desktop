import { CoreError } from "../errors.js";
import { titleFromText } from "../sessions/history.js";
import { RuntimeBinding } from "./runtime-binding.js";
import type { Sessions } from "../sessions/sessions.js";
import { extensionShortcuts } from "../extensions/shortcuts.js";
import { initTheme } from "@earendil-works/pi-coding-agent";
import { ExtensionUI, type Audience, type ExtensionEvents } from "../extensions/ui.js";
import type { AgentSessionRuntime } from "@earendil-works/pi-coding-agent";
import type {
  BrowserAutomation,
  MethodParams,
  ModelSelection,
  ThinkingLevel,
  WorkspacePreferences,
} from "@pi-desktop/protocol";
import type { SessionRecord } from "../repository.js";
import type { Skills } from "../resources/skills.js";
import { openSession, sessionSettings } from "../sessions/pi-sessions.js";
import { describeModel, resolveModel } from "./models.js";
import { createChatRuntime, reloadExtensions } from "./runtime.js";

export interface ChatHost {
  registered(id: string): void;
  changed(id: string): void;
  replaced(from: string, threadId: string, draft?: string): void;
  audience: Audience;
  browser?: BrowserAutomation;
}

type Preferences = Pick<WorkspacePreferences, "browserAutomationEnabled" | "codeModeEnabled">;
type Choice = { model?: ModelSelection; thinkingLevel?: ThinkingLevel };
interface Entry {
  binding: RuntimeBinding;
  runtime: AgentSessionRuntime;
  projectId: string | null;
  browser?: BrowserAutomation;
  codeModeEnabled: boolean;
  stale: boolean;
}

// Chat serializes mutations per thread. A socket and a single prompt are both shorter-lived than a runtime.
export class ThreadRuntimes {
  private readonly entries = new Map<string, Entry>();

  private readonly interfaces = new Map<string, ExtensionUI>();
  private closing = false;
  private readonly reservations = new Map<string, { promise: Promise<void>; resolve(): void }>();

  reservation(id: string) {
    return this.reservations.get(id)?.promise;
  }

  isBusy(id: string) {
    const session = this.entries.get(id)?.runtime.session;
    return Boolean(session && !session.isIdle);
  }

  async stop(id: string) {
    const session = this.entries.get(id)?.runtime.session;
    if (!session || session.isIdle) return;
    session.clearQueue();
    if (session.isCompacting) session.abortCompaction();
    await session.abort();
  }

  constructor(
    private readonly sessions: Sessions,
    private readonly running: (id: string) => boolean,
    private readonly assertIdle: (id: string) => void,
    private readonly skills: Skills,
    private readonly preferences: () => Preferences,
    private readonly events: ExtensionEvents,
    private readonly shutdown: (id: string, runtime: AgentSessionRuntime) => void,
  ) {
    initTheme("dark", false);
  }

  state(audience: Audience) {
    return [...this.interfaces.values()].filter((ui) => ui.audience === audience).map((ui) => ui.snapshot);
  }

  components(id: string, audience: Audience) {
    const ui = this.interfaces.get(id);
    return ui?.audience === audience ? ui.components : undefined;
  }

  respond(audience: Audience, { threadId, id, value }: MethodParams<"extensions.respond">) {
    const ui = this.interfaces.get(threadId);
    return { accepted: ui?.audience === audience && ui.respond(id, value) };
  }

  cancel(id: string) {
    this.interfaces.get(id)?.cancel();
  }

  closeDialogs() {
    this.closing = true;
    for (const ui of this.interfaces.values()) ui.close();
  }

  manager(id: string) {
    if (this.reservations.has(id)) return;
    return this.entries.get(id)?.runtime.session.sessionManager;
  }

  stale(id: string) {
    return this.entries.get(id)?.stale === true;
  }

  has(id: string) {
    return this.interfaces.has(id);
  }

  private active(id: string, audience: Audience) {
    const entry = this.entries.get(id);
    if (this.reservations.has(id) || !entry || entry.stale || entry.binding.host.audience !== audience) return;
    return entry.runtime.session;
  }

  private runner(id: string, audience: Audience) {
    return this.active(id, audience)?.extensionRunner;
  }

  models(id: string, audience: Audience) {
    return this.active(id, audience)?.modelRuntime.getAvailableSnapshot().map(describeModel);
  }

  model(id: string, audience: Audience) {
    const model = this.active(id, audience)?.model;
    return model && describeModel(model);
  }

  async bindings(id: string, audience: Audience) {
    const runner = this.runner(id, audience);
    if (!runner) return { shortcuts: [], completions: [] };
    return {
      shortcuts: [...(await extensionShortcuts(runner)).keys()],
      completions: runner
        .getRegisteredCommands()
        .filter((cmd) => cmd.getArgumentCompletions)
        .map((cmd) => cmd.invocationName),
    };
  }

  async complete({ threadId, name, prefix }: MethodParams<"extensions.complete">, audience: Audience) {
    const command = this.runner(threadId, audience)?.getCommand(name);
    return (await command?.getArgumentCompletions?.(prefix)) ?? [];
  }

  async shortcut(id: string, key: string, audience: Audience) {
    const runner = this.runner(id, audience);
    if (!runner) return { handled: false };
    const shortcuts = await extensionShortcuts(runner);
    const shortcut = [...shortcuts].find(([name]) => name === key)?.[1];
    if (!shortcut) return { handled: false };
    await shortcut.handler(runner.createContext());
    return { handled: true };
  }

  rename(id: string, title: string) {
    this.entries.get(id)?.runtime.session.setSessionName(title);
  }

  commands(id: string, audience: Audience) {
    const session = this.active(id, audience);
    if (!session) return;
    const commands = session.extensionRunner.getRegisteredCommands().map(({ invocationName, description }) => ({
      name: invocationName,
      description: description ?? "",
    }));
    const templates = session.promptTemplates.map(({ name, description, argumentHint }) => ({
      name,
      description,
      argumentHint,
    }));
    const skills = session.settingsManager.getEnableSkillCommands()
      ? session.resourceLoader
          .getSkills()
          .skills.map(({ name, description }) => ({ name: "skill:" + name, description }))
      : [];
    return [
      ...commands,
      ...templates.filter((item) => !commands.some((command) => command.name === item.name)),
      ...skills,
    ];
  }

  async acquire(thread: SessionRecord, host: ChatHost, choice: Choice = {}) {
    const { id, projectId, cwd } = thread;
    const { browserAutomationEnabled, codeModeEnabled } = this.preferences();
    const run = browserAutomationEnabled ? host.browser : undefined;
    const entry = this.entries.get(id);
    if (entry) {
      const { session } = entry.runtime;
      if (
        this.interfaces.get(id)?.audience === host.audience &&
        !entry.stale &&
        entry.projectId === projectId &&
        entry.runtime.cwd === cwd &&
        entry.browser === run &&
        entry.codeModeEnabled === codeModeEnabled &&
        (!thread.sessionFile || session.sessionManager.getSessionFile() === thread.sessionFile) &&
        session.settingsManager.isProjectTrusted() === sessionSettings(cwd, projectId !== null).isProjectTrusted()
      ) {
        entry.binding.host = host;
        if (
          choice.model &&
          (session.model?.provider !== choice.model.provider || session.model.id !== choice.model.id)
        ) {
          await session.setModel(resolveModel(session.modelRuntime, choice.model));
        }
        if (choice.thinkingLevel && session.thinkingLevel !== choice.thinkingLevel) {
          session.setThinkingLevel(choice.thinkingLevel);
        }
        return entry.runtime;
      }
      await this.release(id);
    }
    const ui = new ExtensionUI(id, host.audience, this.events);
    if (this.closing) ui.close();
    this.interfaces.set(id, ui);
    try {
      const binding = new RuntimeBinding(
        thread,
        ui,
        host,
        {
          browser: run ? { threadId: id, run } : undefined,
          codeModeEnabled,
        },
        this.sessions,
        {
          running: this.running,
          reserve: (key) => {
            this.assertIdle(key);
            let unlock!: () => void;
            const promise = new Promise<void>((resolve) => {
              unlock = resolve;
            });
            this.reservations.set(key, { promise, resolve: unlock });
          },
          unlock: (key) => {
            this.reservations.get(key)?.resolve();
            this.reservations.delete(key);
          },
          transfer: (from, next) => this.transfer(from, next),
          discard: (key) => this.discard(key),
        },
      );
      const runtime = await createChatRuntime(openSession(thread), cwd, choice, {
        binding,
        shutdown: (runtime) => this.shutdown(binding.thread.id, runtime),
        skills: this.skills,
      });
      this.entries.set(id, { binding, runtime, projectId, browser: run, codeModeEnabled, stale: false });
      return runtime;
    } catch (error) {
      this.interfaces.delete(id);
      ui.close();
      throw error;
    }
  }

  async replace(thread: SessionRecord, host: ChatHost, target?: SessionRecord, forkBefore?: string) {
    const runtime = await this.acquire(thread, host);
    const commands = runtime.session.extensionRunner.createCommandContext();
    if (forkBefore) return commands.fork(forkBefore);
    if (!target) return commands.newSession();
    if (!target.sessionFile) throw new CoreError("NotFound", "会话不存在", "threadNotFound");
    return commands.switchSession(target.sessionFile);
  }

  async fork(thread: SessionRecord, host: ChatHost, entryId?: string, position: "at" | "before" = "at") {
    const runtime = await this.acquire(thread, host);
    const { binding } = this.entries.get(thread.id)!;
    const manager = runtime.session.sessionManager;
    const target = entryId ?? manager.getLeafId();
    if (!target || !manager.getEntry(target)) throw new CoreError("NotFound", "消息已不存在", "messageNotFound");
    const result = await binding.replace(runtime, () => runtime.fork(target, { position }), undefined, false);
    if (result.cancelled) return null;
    const label = !entryId ? "副本" : position === "before" ? "重发" : "分支";
    return this.sessions.update(binding.thread.id, { title: titleFromText(label + " · " + thread.title) });
  }

  invalidate(projectId?: string) {
    for (const entry of this.entries.values()) {
      if (projectId === undefined || entry.projectId === projectId) entry.stale = true;
    }
  }

  async reload(thread: SessionRecord, host: ChatHost) {
    const old = this.entries.get(thread.id);

    const runtime = await this.acquire(thread, host);
    if (runtime !== old?.runtime) {
      host.registered(thread.id);
      return;
    }
    try {
      const ui = this.interfaces.get(thread.id)!;
      await reloadExtensions(runtime, ui);
      host.registered(thread.id);
    } catch (error) {
      await this.release(thread.id);
      throw error;
    }
  }

  owns(id: string, runtime: AgentSessionRuntime) {
    return this.entries.get(id)?.runtime === runtime;
  }

  private async transfer(from: string, next: SessionRecord) {
    const entry = this.entries.get(from)!;
    if (from !== next.id) await this.release(next.id);
    this.discard(from);
    const ui = new ExtensionUI(next.id, entry.binding.host.audience, this.events);
    if (this.closing) ui.close();
    this.interfaces.set(next.id, ui);
    entry.projectId = next.projectId;
    this.entries.set(next.id, entry);
    return ui;
  }

  private discard(threadId: string) {
    const entry = this.entries.get(threadId);
    this.entries.delete(threadId);
    entry?.binding.host.registered(threadId);
    const ui = this.interfaces.get(threadId);
    this.interfaces.delete(threadId);
    ui?.close();
  }

  async release(threadId: string) {
    const entry = this.entries.get(threadId);
    this.discard(threadId);
    await entry?.runtime.dispose();
  }

  async close() {
    await Promise.all([...this.entries.keys()].map((id) => this.release(id)));
  }
}
