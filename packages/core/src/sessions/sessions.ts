import { randomUUID } from "node:crypto";
import { mkdir, realpath, rm, rmdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { splitConversationQuotes, type Message, type Thread } from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import type { Projects } from "../projects/projects.js";
import type { SessionRecord, SessionRepository, ThreadPatch } from "../repository.js";
import { listSessions, readSession } from "./pi-sessions.js";
import { NEW_THREAD_TITLE, sessionHistory, titleFromText } from "./history.js";
import { activityPreview } from "./activity-preview.js";

function toThread({
  id, projectId, title, pinned, archived, updatedAt, preview, unreadVersion, parentThreadId, sourceEntryId,
}: SessionRecord): Thread {
  return { id, projectId, title, pinned, archived, updatedAt, preview, unreadVersion, parentThreadId, sourceEntryId };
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

  async create(projectId: string | null) {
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
          pinned: false,
          archived: false,
          updatedAt: Date.now(),
        }),
      );
    } catch (error) {
      if (projectId === null) await rmdir(cwd).catch(() => undefined);
      throw error;
    }
  }

  createSideChat(threadId: string, entryId?: string) {
    const parent = this.require(threadId);
    if (parent.archived) throw new CoreError("Conflict", "会话已经归档", "threadArchived");
    if (entryId && readSession(parent)?.getEntry(entryId)?.type !== "message") {
      throw new CoreError("NotFound", "消息已不存在", "messageNotFound");
    }
    return toThread(this.repository.insertThread({
      id: randomUUID(),
      parentThreadId: parent.id,
      sourceEntryId: entryId,
      projectId: parent.projectId,
      cwd: parent.cwd,
      title: NEW_THREAD_TITLE,
      pinned: false,
      archived: false,
      updatedAt: Date.now(),
      sessionFile: null,
    }));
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

  async clone(id: string) {
    const original = this.require(id);
    const manager = readSession(original);
    const leaf = manager?.getLeafId();
    const sessionFile = leaf && manager?.createBranchedSession(leaf);
    if (!sessionFile) throw new CoreError("NotFound", "没有可复制的会话消息", "messageNotFound");
    try {
      return toThread(this.repository.insertThread({
        ...original,
        id: randomUUID(),
        title: titleFromText(`副本 · ${original.title}`),
        pinned: false,
        archived: false,
        updatedAt: Date.now(),
        unreadVersion: undefined,
        sessionFile,
      }));
    } catch (error) {
      await rm(sessionFile, { force: true });
      throw error;
    }
  }

  fork(id: string, entryId: string, regenerate = false) {
    const original = this.require(id);
    const manager = readSession(original);
    const messages = manager && sessionHistory(id, manager).messages;
    const index = messages?.findIndex((message) => message.entryId === entryId) ?? -1;
    if (!manager || !messages || index < 0) throw new CoreError("NotFound", "消息已不存在", "messageNotFound");
    const target = messages[index];
    const prompt = target.role === "user" ? target : messages.slice(0, index).reverse().find((message) => message.role === "user");
    if (regenerate && !prompt) throw new CoreError("Conflict", "找不到这一轮的用户消息", "turnPromptNotFound");
    const parent = regenerate && prompt?.entryId ? manager.getEntry(prompt.entryId)?.parentId : entryId;
    const branch = parent ? manager : SessionManager.create(original.cwd, manager.getSessionDir(), {
          parentSession: original.sessionFile ?? undefined,
        });
    const sessionFile = parent ? branch.createBranchedSession(parent) : branch.getSessionFile();
    const thread = toThread(this.repository.insertThread({
      ...original,
      id: randomUUID(),
      title: titleFromText(`${regenerate ? "重发" : "分支"} · ${original.title}`),
      pinned: false,
      archived: false,
      updatedAt: Date.now(),
      preview: activityPreview((regenerate ? prompt : target)?.content),
      unreadVersion: undefined,
      sessionFile: sessionFile ?? null,
    }));
    return { thread, prompt, branch };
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
