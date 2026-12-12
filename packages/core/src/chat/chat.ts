import type { AgentSessionRuntime, SessionManager } from "@earendil-works/pi-coding-agent";
import { splitConversationQuotes, type BrowserAutomation, type ChatImage, type MethodParams, type ModelSelection, type ThinkingLevel, type WorkspacePreferences } from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import type { Sessions } from "../sessions/sessions.js";
import { historyPage, liveHistoryPage } from "../sessions/history-page.js";
import { openSession, readSession } from "../sessions/pi-sessions.js";
import { ChatRun, type ChatEvents } from "./run.js";
import { createChatRuntime } from "./runtime.js";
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
  runtime?: AgentSessionRuntime;
  accepted?: boolean;
  usesBrowser: boolean;
}

export class Chat {
  private readonly runs = new Map<string, ActiveRun>();
  private readonly compactions = new Map<string, {
    stop: () => void;
    done: Promise<{ canceled: boolean }>;
  }>();

  constructor(
    private readonly sessions: Sessions,
    private readonly events: ChatEvents,
    private readonly skills: Skills,
    private readonly getPreferences: () => Pick<WorkspacePreferences, "browserAutomationEnabled" | "codeModeEnabled">,
  ) {}

  history(params: MethodParams<"threads.history">) {
    const record = this.sessions.require(params.threadId);
    const active = this.runs.get(params.threadId);
    if (active?.accepted) return liveHistoryPage(params, active.run.messages);
    return historyPage(params, readSession(record));
  }

  messages(threadId: string) {
    const active = this.runs.get(threadId);
    if (active?.accepted) {
      this.sessions.require(threadId);
      return active.run.messages;
    }
    return this.sessions.messages(threadId);
  }

  isRunning(threadId: string) {
    return this.runs.get(threadId)?.accepted === true || this.compactions.has(threadId);
  }

  assertIdle(threadId: string) {
    if (this.runs.has(threadId) || this.compactions.has(threadId)) {
      throw new CoreError("RunInProgress", "上一轮仍在生成", "runInProgress");
    }
  }

  fork(threadId: string, entryId: string) {
    this.assertIdle(threadId);
    return this.sessions.fork(threadId, entryId).thread;
  }

  clone(threadId: string) {
    this.assertIdle(threadId);
    return this.sessions.clone(threadId);
  }

  tree(threadId: string) {
    return sessionTree(this.sessions.require(threadId));
  }

  navigate(threadId: string, entryId: string) {
    return switchSessionBranch(this.editableThread(threadId), entryId);
  }

  compact(threadId: string, instructions?: string) {
    const thread = this.editableThread(threadId);
    const controller = new AbortController();
    const done = compactSession(thread, this.skills, controller.signal, instructions);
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

  async regenerate({ threadId, entryId, text }: MethodParams<"chat.regenerate">, browser?: BrowserAutomation) {
    this.assertIdle(threadId);
    const { thread, prompt, branch } = this.sessions.fork(threadId, entryId, true);
    try {
      if (!prompt) throw new CoreError("Conflict", "找不到这一轮的用户消息", "turnPromptNotFound");
      const input = text ?? prompt.content;
      if (!input.trim() && !prompt.images?.length) throw new CoreError("Conflict", "原消息没有可重发的内容", "nothingToResend");
      const { result, start } = await this.prepare({ threadId: thread.id, text: input, images: prompt.images }, branch, browser);
      return { result: { ...result, thread: this.sessions.require(thread.id) }, start };
    } catch (error) {
      await this.sessions.delete(thread.id);
      throw error;
    }
  }

  async prepare({ threadId, text, images, references, ...choice }: ChatInput, target?: SessionManager, browser?: BrowserAutomation) {
    const thread = this.editableThread(threadId);
    const { prompt, source } = await resolvePromptReferences(text, references ?? [], thread, this.skills);
    const current = this.editableThread(threadId);
    if (current.cwd !== thread.cwd || current.projectId !== thread.projectId) {
      throw new CoreError("Conflict", "会话的项目已改变，请重新选择引用文件", "fileReferenceProjectChanged");
    }
    const { browserAutomationEnabled, codeModeEnabled } = this.getPreferences();
    const browserPlugin = browserAutomationEnabled && browser ? { threadId, run: browser } : undefined;
    const manager = target ?? openSession(thread);
    const run = new ChatRun(threadId, { prompt, source, images }, manager, this.events);
    const active: ActiveRun = { run, usesBrowser: Boolean(browserPlugin) };
    this.runs.set(threadId, active);
    try {
      const runtime = await createChatRuntime(manager, thread.cwd, choice, {
        skills: this.skills,
        projectId: thread.projectId,
        plugins: { browser: browserPlugin, codeModeEnabled },
      });
      active.runtime = runtime;
      const { session } = runtime;
      if (!session.model) {
        throw new CoreError("ModelUnavailable", "没有可用模型，请先在 Pi 中配置模型和凭据", "noModelAvailable");
      }
      if (images?.length && !session.model.input.includes("image")) {
        throw new CoreError("ModelUnavailable", "当前模型不支持图片，请切换模型后再发送", "modelDoesNotSupportImages");
      }
      const latest = this.sessions.require(threadId);
      if (latest.archived) throw new CoreError("Conflict", "会话已经归档", "threadArchived");
      this.sessions.updateRunIndex(threadId, manager.getSessionFile(), { prompt: source });
      active.accepted = true;
      return {
        result: run.accepted,
        start: () => this.execute(threadId, runtime, run, manager.getSessionFile()),
      };
    } catch (error) {
      try {
        await active.runtime?.dispose();
      } finally {
        this.runs.delete(threadId);
        run.discard();
      }
      throw error;
    }
  }

  async enqueue({ threadId, text, images, references, mode }: MethodParams<"chat.enqueue">, browser?: BrowserAutomation) {
    const active = this.runs.get(threadId);
    if (!active) {
      const { start } = await this.prepare({ threadId, text, images, references }, undefined, browser);
      return start;
    }
    if (active.usesBrowser && !browser) {
      throw new CoreError("Conflict", "请在本机桌面窗口继续使用浏览器的会话", "desktopWindowRequired");
    }
    const thread = this.unarchivedThread(threadId);
    const input = await resolvePromptReferences(text, references ?? [], thread, this.skills);
    const current = this.unarchivedThread(threadId);
    if (current.cwd !== thread.cwd || current.projectId !== thread.projectId) {
      throw new CoreError("Conflict", "会话的项目已改变，请重新选择引用文件", "fileReferenceProjectChanged");
    }
    const session = active.runtime?.session;
    if (!active.accepted || !session || active !== this.runs.get(threadId)) {
      throw new CoreError("Conflict", "生成已结束，请重新发送消息", "chatGenerationEnded");
    }
    if (images?.length && !session.model?.input.includes("image")) {
      throw new CoreError("ModelUnavailable", "当前模型不支持图片，请切换模型后再发送", "modelDoesNotSupportImages");
    }
    await active.run.enqueue(session, mode, { ...input, images, preview: splitConversationQuotes(text).text });
  }

  async stop(threadId: string) {
    this.sessions.require(threadId);
    this.compactions.get(threadId)?.stop();
    const active = this.runs.get(threadId);
    await active?.run.stop(active.runtime?.session);
  }

  async close() {
    const compacting = [...this.compactions.values()];
    compacting.forEach(({ stop }) => stop());
    await Promise.allSettled(
      [...compacting.map(({ done }) => done), ...[...this.runs.values()].map(async ({ run, runtime }) => {
        try {
          await run.stop(runtime?.session);
        } finally {
          await run.done;
        }
      })],
    );
  }

  private async execute(threadId: string, runtime: AgentSessionRuntime, run: ChatRun, sessionFile?: string) {
    let result: Awaited<ReturnType<ChatRun["execute"]>> | undefined;
    try {
      result = await run.execute(runtime.session);
      this.sessions.updateRunIndex(threadId, sessionFile, { reply: result.message });
    } finally {
      try {
        await runtime.dispose();
      } finally {
        this.runs.delete(threadId);
        run.discard();
        if (result) this.events.finished({ threadId, ...result });
      }
    }
  }
}
