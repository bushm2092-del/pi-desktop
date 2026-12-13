import { TaskReviews } from "../task-review/coordinator.js";
import type { ExtensionEvents } from "../extensions/ui.js";
import type { AgentSessionRuntime } from "@earendil-works/pi-coding-agent";
import {
  splitConversationQuotes,
  type ChatImage,
  type MethodParams,
  type ModelSelection,
  type ThinkingLevel,
  type WorkspacePreferences,
} from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import type { Sessions } from "../sessions/sessions.js";
import { sessionHistory } from "../sessions/history.js";
import { historyPage, liveHistoryPage } from "../sessions/history-page.js";
import { readSession } from "../sessions/pi-sessions.js";
import { ChatRun, type ChatEvents } from "./run.js";
import { ThreadRuntimes, type ChatHost } from "./thread-runtimes.js";
import { resolvePromptReferences } from "./prompt-references.js";
import type { Skills } from "../resources/skills.js";
import { sessionTree, switchSessionBranch } from "../sessions/branch-commands.js";
import { compactSession } from "./compact.js";

interface ChatInput {
  threadId: string;
  text: string;
  images?: ChatImage[];
  model?: ModelSelection;
  thinkingLevel?: ThinkingLevel;
  references?: string[];
}

interface ActiveRun {
  run: ChatRun;
  runtime: AgentSessionRuntime;
  usesBrowser: boolean;
}

export class Chat {
  readonly reviews: TaskReviews;
  readonly runtimes: ThreadRuntimes;
  private readonly transitions = new Map<string, Promise<unknown>>();
  private readonly activations = new Map<string, Promise<void>>();
  private readonly stoppedTransitions = new Set<string>();
  private readonly runs = new Map<string, ActiveRun>();
  private readonly compactions = new Map<
    string,
    {
      stop: () => void;
      done: Promise<{ canceled: boolean }>;
    }
  >();

  constructor(
    private readonly sessions: Sessions,
    private readonly events: ChatEvents,
    private readonly skills: Skills,
    private readonly getPreferences: () => Pick<WorkspacePreferences, "browserAutomationEnabled" | "codeModeEnabled">,
    extensionEvents: ExtensionEvents,
  ) {
    this.reviews = new TaskReviews(sessions, this, events.boardChanged, () => getPreferences().browserAutomationEnabled);
    this.runtimes = new ThreadRuntimes(
      sessions,
      (id) => this.runs.has(id),
      (id) => this.assertIdle(id),
      skills,
      getPreferences,
      extensionEvents,
      (id, runtime) => {
        void this.shutdownThread(id, runtime).catch((error) => console.error("Pi extension shutdown", error));
      },
    );
  }

  private async shutdownThread(id: string, runtime: AgentSessionRuntime) {
    // A plugin may request shutdown during session_start or while handling a command.
    await this.runtimes.reservation(id);
    await this.transitions.get(id);
    await (this.runs.get(id)?.run.done ?? this.compactions.get(id)?.done);
    if (this.runtimes.owns(id, runtime) && !this.transitions.has(id)) {
      await this.release([id], () => {});
    }
  }

  invalidateResources(projectId?: string) {
    this.runtimes.invalidate(projectId);
  }

  private async transition<T>(ids: string[], action: () => Promise<T>) {
    ids.forEach((id) => this.assertIdle(id));
    const done = Promise.resolve().then(action);
    ids.forEach((id) => this.transitions.set(id, done));
    try {
      return await done;
    } finally {
      for (const id of ids) {
        this.transitions.delete(id);
        this.stoppedTransitions.delete(id);
      }
    }
  }

  async release<T>(ids: string[], action: () => T) {
    return this.transition(ids, async () => {
      ids.forEach(id => this.reviews.cancel(id));
      await Promise.all(ids.map((id) => this.runtimes.release(id)));
      return action();
    });
  }

  async activate(threadId: string, host: ChatHost) {
    const activating = this.activations.get(threadId);
    if (activating) return activating;
    if (
      (this.runtimes.has(threadId) && !this.runtimes.stale(threadId)) ||
      this.runs.has(threadId) ||
      this.transitions.has(threadId) ||
      this.runtimes.reservation(threadId)
    ) return;
    const thread = this.sessions.require(threadId);
    if (thread.archived || !thread.sessionFile) return;
    const task = this.transition([threadId], async () => {
      await this.runtimes.acquire(thread, host);
      host.registered(threadId);
    });
    this.activations.set(threadId, task);
    try {
      await task;
    } finally {
      this.activations.delete(threadId);
    }
  }

  shortcut(threadId: string, key: string, host: ChatHost) {
    const invoke = () => this.runtimes.shortcut(threadId, key, host.audience);
    return this.runs.has(threadId) ? invoke() : this.transition([threadId], invoke);
  }

  reload(threadId: string, host: ChatHost) {
    return this.transition([threadId], () => this.runtimes.reload(this.unarchivedThread(threadId), host));
  }

  history(params: MethodParams<"threads.history">) {
    const record = this.sessions.require(params.threadId);
    const active = this.runs.get(params.threadId);
    if (active) return liveHistoryPage(params, active.run.messages);
    return historyPage(params, this.runtimes.manager(record.id) ?? readSession(record));
  }

  messages(threadId: string) {
    const active = this.runs.get(threadId);
    if (active) {
      this.sessions.require(threadId);
      return active.run.messages;
    }
    const manager = this.runtimes.manager(threadId);
    return manager ? sessionHistory(threadId, manager).messages : this.sessions.messages(threadId);
  }

  isRunning(threadId: string) {
    return this.runs.has(threadId) || this.compactions.has(threadId) || this.runtimes.isBusy(threadId);
  }

  assertIdle(threadId: string) {
    if (this.runtimes.reservation(threadId) || this.transitions.has(threadId) || this.isRunning(threadId)) {
      throw new CoreError("RunInProgress", "上一轮仍在生成", "runInProgress");
    }
  }

  async replace({ threadId, targetId, forkBefore }: MethodParams<"threads.replace">, host: ChatHost) {
    await this.activations.get(threadId);
    this.reviews.cancel(threadId);
    return this.transition([threadId], () =>
      this.runtimes.replace(
        this.unarchivedThread(threadId),
        host,
        targetId ? this.unarchivedThread(targetId) : undefined,
        forkBefore,
      ),
    );
  }

  fork(threadId: string, host: ChatHost, entryId?: string, position?: "at" | "before") {
    return this.transition([threadId], () =>
      this.runtimes.fork(this.unarchivedThread(threadId), host, entryId, position),
    );
  }

  tree(threadId: string) {
    return sessionTree(this.sessions.require(threadId));
  }

  navigate(threadId: string, entryId: string, host: ChatHost) {
    return this.transition([threadId], async () => {
      const thread = this.unarchivedThread(threadId);
      if (!thread.sessionFile) throw new CoreError("NotFound", "消息已不存在", "messageNotFound");
      const { session } = await this.runtimes.acquire(thread, host);
      this.reviews.cancel(threadId);
      return switchSessionBranch(session, entryId);
    });
  }

  compact(threadId: string, instructions: string | undefined, host: ChatHost) {
    const thread = this.editableThread(threadId);
    this.reviews.cancel(threadId);
    const controller = new AbortController();
    if (!thread.sessionFile) throw new CoreError("Conflict", "会话没有可压缩的上下文", "compactionFailed");
    const done = this.runtimes.acquire(thread, host).then(async ({ session }) => {
      await session.settingsManager.reload();
      return compactSession(session, controller.signal, instructions);
    });
    this.compactions.set(threadId, { stop: () => controller.abort(), done });
    return done.finally(() => {
      this.compactions.delete(threadId);
    });
  }

  private editableThread(threadId: string) {
    this.assertIdle(threadId);
    return this.unarchivedThread(threadId);
  }

  private unarchivedThread(threadId: string) {
    const thread = this.sessions.require(threadId);
    if (thread.archived) throw new CoreError("Conflict", "会话已经归档", "threadArchived");
    return thread;
  }

  async regenerate({ threadId, entryId, text }: MethodParams<"chat.regenerate">, host: ChatHost) {
    this.assertIdle(threadId);
    const { prompt, entryId: userEntry } = this.sessions.promptAt(threadId, entryId);
    const input = text ?? prompt.content;
    if (!input.trim() && !prompt.images?.length)
      throw new CoreError("Conflict", "原消息没有可重发的内容", "nothingToResend");
    const thread = await this.fork(threadId, host, userEntry, "before");
    if (!thread) return null;
    try {
      const { result, start } = await this.prepare({ threadId: thread.id, text: input, images: prompt.images }, host);
      return { result: { ...result, thread }, start };
    } catch (error) {
      await this.runtimes.release(thread.id);
      await this.sessions.delete(thread.id);
      throw error;
    }
  }

  async prepare({ threadId, text, images, references, ...choice }: ChatInput, host: ChatHost, correctionRevision?: string) {
    await this.activations.get(threadId);
    const thread = this.editableThread(threadId);
    // A proposed correction is plain text, never a skill, slash command or file mention.
    const { prompt, source } = correctionRevision
      ? { prompt: text, source: text }
      : await resolvePromptReferences(text, references ?? [], thread, this.skills);
    const current = this.editableThread(threadId);
    if (current.cwd !== thread.cwd || current.projectId !== thread.projectId) {
      throw new CoreError("Conflict", "会话的项目已改变，请重新选择引用文件", "fileReferenceProjectChanged");
    }
    return this.transition([threadId], async () => {
      const previous = this.runtimes.manager(threadId);
      const runtime = await this.runtimes.acquire(current, host, choice);
      const { session } = runtime;
      const manager = session.sessionManager;
      const command = prompt.startsWith("/") && session.extensionRunner.getCommand(prompt.slice(1).split(" ", 1)[0]!);
      if (!command && !session.model) {
        throw new CoreError("ModelUnavailable", "没有可用模型，请先在 Pi 中配置模型和凭据", "noModelAvailable");
      }
      if (images?.length && !session.model?.input.includes("image")) {
        throw new CoreError("ModelUnavailable", "当前模型不支持图片，请切换模型后再发送", "modelDoesNotSupportImages");
      }
      const latest = this.sessions.require(threadId);
      if (latest.archived) throw new CoreError("Conflict", "会话已经归档", "threadArchived");
      if (command) this.reviews.cancel(threadId);
      const revision = command || (!latest.review && !correctionRevision)
        ? undefined
        : this.reviews.begin(threadId, correctionRevision);
      if (!command) this.sessions.updateRunIndex(threadId, manager.getSessionFile(), { prompt: source });
      const run = new ChatRun(threadId, { prompt, source, images }, manager, this.events);
      if (this.stoppedTransitions.has(threadId)) run.stop();
      this.runs.set(threadId, {
        run,
        runtime,
        usesBrowser: Boolean(host.browser && this.getPreferences().browserAutomationEnabled),
      });
      return {
        result: run.accepted,
        start: () => {
          this.runtimes.components(threadId, host.audience)?.sent(text);
          const done = this.execute(threadId, runtime, run, host, revision, manager.getSessionFile());
          if (previous !== manager) host.registered(threadId);
          return done;
        },
      };
    });
  }

  async enqueue({ threadId, text, images, references, mode }: MethodParams<"chat.enqueue">, host: ChatHost) {
    const active = this.runs.get(threadId);
    if (!active) {
      const { start } = await this.prepare({ threadId, text, images, references }, host);
      return start;
    }
    if (active.usesBrowser && !host.browser) {
      throw new CoreError("Conflict", "请在本机桌面窗口继续使用浏览器的会话", "desktopWindowRequired");
    }
    const thread = this.unarchivedThread(threadId);
    const input = await resolvePromptReferences(text, references ?? [], thread, this.skills);
    const current = this.unarchivedThread(threadId);
    if (current.cwd !== thread.cwd || current.projectId !== thread.projectId) {
      throw new CoreError("Conflict", "会话的项目已改变，请重新选择引用文件", "fileReferenceProjectChanged");
    }
    const session = active.runtime.session;
    if (active !== this.runs.get(threadId)) {
      throw new CoreError("Conflict", "生成已结束，请重新发送消息", "chatGenerationEnded");
    }
    if (images?.length && !session.model?.input.includes("image")) {
      throw new CoreError("ModelUnavailable", "当前模型不支持图片，请切换模型后再发送", "modelDoesNotSupportImages");
    }
    await active.run.enqueue(session, mode, { ...input, images, preview: splitConversationQuotes(text).text });
  }

  async stop(threadId: string) {
    this.sessions.require(threadId);
    if (this.transitions.has(threadId)) this.stoppedTransitions.add(threadId);
    this.reviews.cancel(threadId);
    this.runtimes.cancel(threadId);
    this.compactions.get(threadId)?.stop();
    const active = this.runs.get(threadId);
    if (active) await active.run.stop(active.runtime.session);
    else if (!this.compactions.has(threadId)) await this.runtimes.stop(threadId);
  }

  async close() {
    await this.reviews.close();
    await Promise.allSettled(this.transitions.values());
    const compacting = [...this.compactions.values()];
    compacting.forEach(({ stop }) => stop());
    await Promise.allSettled([
      ...compacting.map(({ done }) => done),
      ...[...this.runs.values()].map(async ({ run, runtime }) => {
        try {
          await run.stop(runtime.session);
        } finally {
          await run.done;
        }
      }),
    ]);
    await this.runtimes.close();
  }

  private async execute(threadId: string, runtime: AgentSessionRuntime, run: ChatRun, host: ChatHost, revision?: string, sessionFile?: string) {
    let result: Awaited<ReturnType<ChatRun["execute"]>> | undefined;
    try {
      result = await run.execute(runtime.session);
      if (
        this.runtimes.owns(threadId, runtime) &&
        (result.userMessage || result.message.entryId || result.message.status !== "done")
      ) {
        this.sessions.updateRunIndex(threadId, sessionFile, { reply: result.message });
      }
    } finally {
      this.runs.delete(threadId);
      run.discard();
      if (result) this.events.finished({ threadId, ...result });
      if (revision && this.runtimes.owns(threadId, runtime)) {
        const {session} = runtime;
        const final = session.messages.filter(message => message.role === "assistant").at(-1);
        const success = run.completed && final?.stopReason === "stop" &&
          result?.message.status === "done" && !!result.message.entryId &&
          result.message.compaction !== "interrupted" && session.isIdle && !session.pendingMessageCount;
        this.reviews.settled(threadId, revision, host, success, session.model);
      }
    }
  }
}
