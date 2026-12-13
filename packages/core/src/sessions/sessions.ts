import { existsSync, realpathSync, unlinkSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { mkdir, realpath, rm, rmdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { SessionManager } from "@earendil-works/pi-coding-agent";
import { splitConversationQuotes, type ReviewConfig, type TaskReview, type BoardColumn, type BoardTarget, type Message, type Thread } from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import type { Projects } from "../projects/projects.js";
import type { SessionRecord, SessionRepository, ThreadPatch } from "../repository.js";
import { listSessions, readSession } from "./pi-sessions.js";
import { NEW_THREAD_TITLE, sessionHistory, titleFromText } from "./history.js";
import { activityPreview } from "./activity-preview.js";

function toThread({
  id, projectId, title, pinned, archived, updatedAt, preview, unreadVersion, parentThreadId, sourceEntryId, board, review,
}: SessionRecord): Thread {
  return { id, projectId, title, pinned, archived, updatedAt, preview, unreadVersion, parentThreadId, sourceEntryId, board, review };
}

export class Sessions {
  constructor(
    private readonly repository: SessionRepository,
    private readonly projects: Projects,
    private readonly conversationWorkspaceRoot: string,
    private readonly personalDirectory = homedir(),
  ) {}

  directory(projectId: string | null) {
    return projectId ? this.projects.require(projectId).path : this.personalDirectory;
  }

  sessionTarget(path: string) {
    const rows = this.repository.listThreads();
    const exact = rows.find(row => row.sessionFile === path);
    if (!exact && !existsSync(path)) throw new CoreError("NotFound", "会话不存在", "threadNotFound");
    const file = exact ? path : realpathSync(path);
    const existing = exact ?? rows.find(row => row.sessionFile === file);
    if (existing?.archived) throw new CoreError("Conflict", "会话已经归档", "threadArchived");
    return { file: existing?.sessionFile ?? file, existing };
  }

  adopt(manager: SessionManager, source: SessionRecord, reason: string) {
    const sessionFile = manager.getSessionFile();
    if (!sessionFile) throw new Error("Missing Pi session file");
    const cwd = manager.getCwd();
    const projectId = cwd === source.cwd ? source.projectId : this.projects.list().find(p => p.path === cwd)?.id ?? null;
    const id = randomUUID();
    const history = sessionHistory(id, manager).messages;
    const name = manager.getSessionName() || (reason === "fork" ? "分支 · " + source.title : history[0]?.content);
    return this.repository.insertThread({
      id, projectId, cwd, sessionFile, title: name ? titleFromText(name) : NEW_THREAD_TITLE,
      pinned: false, archived: false, updatedAt: Date.now(), preview: activityPreview(history.at(-1)?.content),
    });
  }

  projectThreadIds(projectId: string) {
    return this.repository.listThreads().filter(thread => thread.projectId === projectId).map(thread => thread.id);
  }

  async list() {
    const locations = this.projects.list().map((project) => ({ cwd: project.path, projectId: project.id }));
    const sources = locations.some(({ cwd }) => cwd === this.personalDirectory)
      ? locations
      : [...locations, { cwd: this.personalDirectory, projectId: null }];
    const found = await Promise.all(
      sources.map(async ({ cwd, projectId }) => {
        const sessions = await listSessions(cwd, projectId !== null);
        return sessions
          .filter((session) => !session.cwd || session.cwd === cwd)
          .map((session): SessionRecord => ({
            id: randomUUID(),
            projectId,
            title: session.name || titleFromText(session.firstMessage),
            pinned: false,
            archived: false,
            updatedAt: session.modified.getTime(),
            preview: session.firstMessage === "(no messages)" ? undefined : activityPreview(session.firstMessage),
            cwd,
            sessionFile: session.path,
          }));
      }),
    );
    const activeProjects = new Set(this.projects.list().map(({ id }) => id));
    const current = found
      .flat()
      .filter(({ projectId }) => projectId === null || activeProjects.has(projectId));
    if (current.length) this.repository.indexSessions(current);
    return this.repository.listThreads().map(toThread);
  }

  placeOnBoard(id: string, target: BoardTarget | null, review?: TaskReview) {
    const thread = this.require(id);
    if (target && thread.archived) throw new CoreError("Conflict", "会话已归档", "boardPlacementChanged");
    if (target?.anchor) {
      const anchor = this.require(target.anchor.id);
      if (anchor.id === id || anchor.archived || anchor.board?.column !== target.column)
        throw new CoreError("Conflict", "会话位置已变更", "boardPlacementChanged");
    }
    this.repository.placeOnBoard(id, target, review ?? (thread.review && thread.board?.column !== target?.column
      ? { ...thread.review, revision: randomUUID(), phase: "idle", attempts: 0 }
      : thread.review));
  }

  async create(projectId: string | null, boardColumn?: BoardColumn, config?: ReviewConfig) {
    const id = randomUUID();
    const cwd = projectId === null ? await this.createWorkspace(id) : this.directory(projectId);
    try {
      return toThread(
        this.repository.insertThread({
          id,
          projectId,
          cwd,
          sessionFile: null,
          title: NEW_THREAD_TITLE,
          review: config && config.mode !== "manual" ? {
            ...config, revision: randomUUID(), phase: "idle", attempts: 0, history: [],
          } : undefined,
          pinned: false,
          archived: false,
          updatedAt: Date.now(),
        }, boardColumn),
      );
    } catch (error) {
      if (projectId === null) await rmdir(cwd).catch(() => undefined);
      throw error;
    }
  }

  createSideChat(threadId: string, entryId?: string) {
    const parent = this.require(threadId);
    if (parent.archived) throw new CoreError("Conflict", "会话已经归档", "threadArchived");
    // Branch a separate manager so the parent's active leaf and in-flight run stay untouched.
    const manager = readSession(parent);
    const target = entryId ? manager?.getEntry(entryId) : manager?.getBranch().reverse().find(
      entry => entry.type === "message" && (entry.message.role === "user" || entry.message.role === "assistant"),
    );
    if (!manager || target?.type !== "message" ||
        (target.message.role !== "user" && target.message.role !== "assistant")) {
      throw new CoreError("NotFound", "消息已不存在", "messageNotFound");
    }
    const sessionFile = manager.createBranchedSession(entryId ?? manager.getLeafId()!);
    if (!sessionFile) throw new Error("Missing Pi branch file");
    try {
      return toThread(this.repository.insertThread({
        id: randomUUID(),
        parentThreadId: parent.id,
        sourceEntryId: target.id,
        projectId: parent.projectId,
        cwd: parent.cwd,
        title: NEW_THREAD_TITLE,
        pinned: false,
        archived: false,
        updatedAt: Date.now(),
        sessionFile,
      }));
    } catch (error) {
      unlinkSync(sessionFile);
      throw error;
    }
  }

  private async createWorkspace(id: string) {
    try {
      await mkdir(this.conversationWorkspaceRoot, { recursive: true, mode: 0o700 });
      const root = await realpath(this.conversationWorkspaceRoot);
      const directory = join(root, id);
      await mkdir(directory, { mode: 0o700 });
      return directory;
    } catch {
      throw new CoreError(
        "InvalidDirectory",
        "无法创建会话工作目录，请检查 Pi Desktop 配置中的 conversationWorkspaceRoot",
        "conversationWorkspaceUnavailable",
      );
    }
  }

  require(id: string) {
    const thread = this.repository.getThread(id);
    if (!thread) throw new CoreError("NotFound", "会话不存在", "threadNotFound");
    return thread;
  }

  update(id: string, patch: ThreadPatch) {
    this.require(id);
    return toThread(this.repository.updateThread(id, patch));
  }

  move(id: string, projectId: string | null) {
    this.directory(projectId);
    return this.update(id, { projectId });
  }

  reorder(ids: readonly string[]) {
    ids.forEach((id) => this.require(id));
    this.repository.reorderThreads([...new Set(ids)]);
  }

  archiveMany(ids: readonly string[]) {
    ids.forEach((id) => this.require(id));
    this.repository.archiveThreads(ids);
  }

  markRead(threadId: string, version: number) {
    return this.repository.markRead(threadId, version);
  }

  markAllRead() {
    return this.repository.markAllRead();
  }

  promptAt(id: string, entryId: string) {
    const messages = this.messages(id);
    const index = messages.findIndex(message => message.entryId === entryId);
    if (index < 0) throw new CoreError("NotFound", "消息已不存在", "messageNotFound");
    const prompt = messages.slice(0, index + 1).reverse().find(message => message.role === "user");
    if (!prompt?.entryId) throw new CoreError("Conflict", "找不到这一轮的用户消息", "turnPromptNotFound");
    return { prompt, entryId: prompt.entryId };
  }

  updateRunIndex(
    id: string,
    sessionFile: string | undefined,
    { prompt, reply }: { prompt?: string; reply?: Message },
  ) {
    const thread = this.repository.getThread(id);
    if (!thread) return;
    const visiblePrompt = prompt && splitConversationQuotes(prompt).text;
    this.repository.updateThread(id, {
      sessionFile,
      ...(thread.title === NEW_THREAD_TITLE && visiblePrompt ? { title: titleFromText(visiblePrompt) } : {}),
      preview: activityPreview(reply?.content || visiblePrompt),
      receivedReply: reply?.status === "done" || reply?.status === "failed",
      updatedAt: Date.now(),
    });
  }

  /** 删除会话索引和对应的 Pi 会话文件；否则下次扫描 Pi 目录会把会话重新索引回来。 */
  async delete(id: string) {
    const thread = this.require(id);
    if (thread.sessionFile) await rm(thread.sessionFile, { force: true });
    this.repository.deleteThread(id);
  }

  messages(id: string) {
    const manager = readSession(this.require(id));
    return manager ? sessionHistory(id, manager).messages : [];
  }
}
