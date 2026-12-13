import type { BoardColumn, BoardTarget, Project, Thread } from "@pi-desktop/protocol";

export interface SessionRecord extends Thread {
  cwd: string;
  sessionFile: string | null;
}

export type ProjectPatch = Partial<Pick<Project, "name" | "pinned" | "partition">>;
export type ThreadPatch = Partial<
  Pick<SessionRecord, "title" | "pinned" | "archived" | "updatedAt" | "sessionFile" | "projectId" | "preview">
> & { receivedReply?: boolean };

export type SkillScope = "user" | "project";

/** 技能启停策略由桌面应用保存，Pi 的资源加载器只接收过滤后的结果。 */
export interface SkillPolicyRepository {
  getDisabled(scope: SkillScope, projectId: string | null): ReadonlySet<string>;
  setEnabled(scope: SkillScope, projectId: string | null, name: string, enabled: boolean): void;
}

export interface ProjectRepository {
  listProjects(): Project[];
  getProject(id: string): Project | undefined;
  createProject(name: string, path: string): Project | undefined;
  updateProject(id: string, patch: ProjectPatch): Project;
  removeProject(id: string): void;
  reorderProjects(ids: readonly string[]): void;
  listPartitions(): string[];
}

export interface SessionRepository {
  listThreads(): SessionRecord[];
  getThread(id: string): SessionRecord | undefined;
  insertThread(record: SessionRecord, boardColumn?: BoardColumn): SessionRecord;
  updateThread(id: string, patch: ThreadPatch): SessionRecord;
  indexSessions(sessions: readonly SessionRecord[]): void;
  placeOnBoard(id: string, target: BoardTarget | null, review?: Thread["review"]): void;
  reorderThreads(ids: readonly string[]): void;
  archiveThreads(ids: readonly string[]): void;
  markRead(threadId: string, version: number): boolean;
  markAllRead(): boolean;
  deleteThread(id: string): void;
}
