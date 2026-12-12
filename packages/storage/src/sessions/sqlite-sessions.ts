import type { DatabaseSync } from "node:sqlite";
import type { SessionRecord, SessionRepository, ThreadPatch } from "@pi-desktop/core";

type SessionRow = Omit<SessionRecord, "pinned" | "archived" | "preview" | "unreadVersion" | "parentThreadId" | "sourceEntryId"> & {
  pinned: number;
  archived: number;
  preview: string | null;
  unreadVersion: number | null;
  parentThreadId: string | null;
  sourceEntryId: string | null;
};
const columns = `id, project_id AS projectId, title, pinned, archived, updated_at AS updatedAt, cwd,
  session_file AS sessionFile, preview, parent_thread_id AS parentThreadId, source_entry_id AS sourceEntryId,
  CASE WHEN reply_version > read_version THEN reply_version END AS unreadVersion`;
const visibleThread = `project_id IS NULL OR EXISTS (
  SELECT 1 FROM projects WHERE projects.id = threads.project_id AND visible = 1
)`;

function toSession({ pinned, archived, preview, unreadVersion, parentThreadId, sourceEntryId, ...row }: SessionRow): SessionRecord {
  return {
    ...row,
    pinned: Boolean(pinned),
    archived: Boolean(archived),
    preview: preview ?? undefined,
    unreadVersion: unreadVersion ?? undefined,
    parentThreadId: parentThreadId ?? undefined,
    sourceEntryId: parentThreadId ? sourceEntryId ?? undefined : undefined,
  };
}

export class SqliteSessions implements SessionRepository {
  constructor(private readonly db: DatabaseSync) {}

  listThreads() {
    const rows = this.db
      .prepare(
        `
      SELECT ${columns} FROM threads
      WHERE ${visibleThread}
      ORDER BY sort_order NULLS FIRST, updated_at DESC, id
    `,
      )
      .all() as SessionRow[];
    return rows.map(toSession);
  }

  getThread(id: string) {
    const row = this.db
      .prepare(
        `
      SELECT ${columns} FROM threads WHERE id = ?
      AND (${visibleThread})
    `,
      )
      .get(id) as SessionRow | undefined;
    return row && toSession(row);
  }

  insertThread(record: SessionRecord) {
    this.db
      .prepare(
        `
      INSERT INTO threads (id, project_id, title, updated_at, cwd, session_file, preview, parent_thread_id, source_entry_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      )
      .run(
        record.id,
        record.projectId,
        record.title,
        record.updatedAt,
        record.cwd,
        record.sessionFile,
        record.preview ?? null,
        record.parentThreadId ?? null,
        record.sourceEntryId ?? null,
      );
    return record;
  }

  updateThread(id: string, patch: ThreadPatch) {
    const row = this.db
      .prepare(
        `
      UPDATE threads SET title = COALESCE(?, title), pinned = COALESCE(?, pinned),
        archived = COALESCE(?, archived), updated_at = COALESCE(?, updated_at),
        session_file = COALESCE(?, session_file),
        preview = COALESCE(?, preview), reply_version = reply_version + ?,
        project_id = CASE WHEN ? THEN ? ELSE project_id END
      WHERE id = ? RETURNING ${columns}
    `,
      )
      .get(
        patch.title ?? null,
        patch.pinned === undefined ? null : Number(patch.pinned),
        patch.archived === undefined ? null : Number(patch.archived),
        patch.updatedAt ?? null,
        patch.sessionFile ?? null,
        patch.preview ?? null,
        Number(patch.receivedReply ?? false),
        Number(Object.hasOwn(patch, "projectId")),
        patch.projectId ?? null,
        id,
      ) as SessionRow;
    return toSession(row);
  }

  markRead(threadId: string, version: number) {
    // A read receipt for an older reply must leave the new reply unread.
    const { changes } = this.db
      .prepare(`
        UPDATE threads SET read_version = reply_version
        WHERE id = ? AND reply_version = ? AND read_version < reply_version AND (${visibleThread})
      `)
      .run(threadId, version);
    return Boolean(changes);
  }

  markAllRead() {
    const { changes } = this.db
      .prepare(`
        UPDATE threads SET read_version = reply_version
        WHERE archived = 0 AND read_version < reply_version AND (${visibleThread})
      `)
      .run();
    return Boolean(changes);
  }

  deleteThread(id: string) {
    this.db.prepare("DELETE FROM threads WHERE id = ?").run(id);
  }

  reorderThreads(ids: readonly string[]) {
    const update = this.db.prepare("UPDATE threads SET sort_order = ? WHERE id = ?");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db.exec("UPDATE threads SET sort_order = NULL WHERE sort_order IS NOT NULL");
      ids.forEach((id, index) => update.run(index, id));
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  archiveThreads(ids: readonly string[]) {
    const update = this.db.prepare("UPDATE threads SET archived = 1 WHERE id = ?");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      ids.forEach((id) => update.run(id));
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  indexSessions(sessions: readonly SessionRecord[]) {
    const upsert = this.db.prepare(`
      INSERT INTO threads (id, project_id, title, updated_at, cwd, session_file, preview) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(session_file) DO UPDATE SET
        updated_at = max(threads.updated_at, excluded.updated_at),
        preview = COALESCE(threads.preview, excluded.preview)
    `);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const session of sessions) {
        upsert.run(
          session.id,
          session.projectId,
          session.title,
          session.updatedAt,
          session.cwd,
          session.sessionFile,
          session.preview ?? null,
        );
      }
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
