import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import { CoreError } from "../errors.js";
import type { Projects } from "../projects/projects.js";
import { spawnPty, type Pty } from "./pty.js";

export const maxTerminalsPerOwner = 8;
const flushDelayMs = 8;
const maxChunkChars = 32 * 1024;
const defaultCols = 80;
const defaultRows = 24;

export interface TerminalEvents {
  output: (event: { ownerId: string; terminalId: string; data: string }) => void;
  exit: (event: { ownerId: string; terminalId: string; exitCode: number | null }) => void;
}

interface OpenOptions {
  projectId?: string | null;
  cwd?: string;
  cols?: number;
  rows?: number;
}

interface Session {
  ownerId: string;
  pty: Pty;
  pending: string;
  timer?: ReturnType<typeof setTimeout>;
  closed: boolean;
}

/** 终端会话管理：每个终端归属一个连接，连接断开、主动关闭或进程退出都会回收 PTY。 */
export class Terminals {
  private readonly sessions = new Map<string, Session>();
  private nextId = 1;

  constructor(
    private readonly projects: Projects,
    private readonly events: TerminalEvents,
    private readonly environment: NodeJS.ProcessEnv = process.env,
  ) {}

  async open(ownerId: string, options: OpenOptions) {
    if (this.count(ownerId) >= maxTerminalsPerOwner) {
      throw new CoreError("Conflict", `最多同时打开 ${maxTerminalsPerOwner} 个终端`, "terminalLimit");
    }
    const cwd = await this.resolveCwd(options);
    const terminalId = `terminal-${this.nextId++}`;
    let process: Pty;
    try {
      process = spawnPty({
        shell: this.shell(),
        cwd,
        cols: options.cols ?? defaultCols,
        rows: options.rows ?? defaultRows,
        env: this.createEnv(),
      });
    } catch {
      throw new CoreError("Conflict", "无法启动终端", "terminalStartFailed");
    }
    const session: Session = { ownerId, pty: process, pending: "", closed: false };
    this.sessions.set(terminalId, session);
    process.onData((data) => this.enqueue(terminalId, session, data));
    process.onExit(({ exitCode }) => {
      if (session.closed) return;
      this.flush(terminalId, session);
      this.release(terminalId, session);
      this.events.exit({ ownerId, terminalId, exitCode });
    });
    return { terminalId, cwd };
  }

  input(ownerId: string, terminalId: string, data: string) {
    this.require(ownerId, terminalId).pty.write(data);
  }

  resize(ownerId: string, terminalId: string, cols: number, rows: number) {
    this.require(ownerId, terminalId).pty.resize(cols, rows);
  }

  close(ownerId: string, terminalId: string) {
    const session = this.sessions.get(terminalId);
    if (session?.ownerId === ownerId) this.dispose(terminalId, session);
  }

  /** 连接断开时回收该连接的全部终端，不再推送通知。 */
  closeOwner(ownerId: string) {
    for (const [terminalId, session] of this.sessions) {
      if (session.ownerId === ownerId) this.dispose(terminalId, session);
    }
  }

  closeAll() {
    for (const [terminalId, session] of this.sessions) this.dispose(terminalId, session);
  }

  private count(ownerId: string) {
    let total = 0;
    for (const session of this.sessions.values()) if (session.ownerId === ownerId) total++;
    return total;
  }

  private shell() {
    if (process.platform === "win32") return this.environment.ComSpec || this.environment.COMSPEC || "cmd.exe";
    return this.environment.SHELL || (process.platform === "darwin" ? "/bin/zsh" : "/bin/sh");
  }

  private require(ownerId: string, terminalId: string) {
    const session = this.sessions.get(terminalId);
    if (!session || session.ownerId !== ownerId) throw new CoreError("NotFound", "终端不存在或已退出", "terminalNotFound");
    return session;
  }

  private async resolveCwd({ projectId, cwd }: OpenOptions) {
    const directory = cwd ?? (projectId ? this.projects.require(projectId).path : homedir());
    const info = await stat(directory).catch(() => undefined);
    if (!info?.isDirectory()) throw new CoreError("InvalidDirectory", "终端工作目录不存在", "terminalDirectoryMissing");
    return directory;
  }

  private createEnv() {
    const env: Record<string, string> = {};
    for (const [key, value] of Object.entries(this.environment)) {
      if (value !== undefined && !key.startsWith("PI_DESKTOP_")) env[key] = value;
    }
    return { ...env, TERM: "xterm-256color", COLORTERM: "truecolor" };
  }

  /** 输出按短时间窗口合并成块再推送，避免高频小帧。 */
  private enqueue(terminalId: string, session: Session, data: string) {
    if (session.closed) return;
    session.pending += data;
    if (session.pending.length >= maxChunkChars) this.flush(terminalId, session);
    else session.timer ??= setTimeout(() => this.flush(terminalId, session), flushDelayMs);
  }

  private flush(terminalId: string, session: Session) {
    clearTimeout(session.timer);
    session.timer = undefined;
    while (session.pending && !session.closed) {
      const data = session.pending.slice(0, maxChunkChars);
      session.pending = session.pending.slice(data.length);
      this.events.output({ ownerId: session.ownerId, terminalId, data });
    }
  }

  private release(terminalId: string, session: Session) {
    session.closed = true;
    clearTimeout(session.timer);
    session.pending = "";
    this.sessions.delete(terminalId);
  }

  private dispose(terminalId: string, session: Session) {
    this.release(terminalId, session);
    try {
      session.pty.kill();
    } catch {
      // 进程已经退出。
    }
  }
}
