import { taskReviewSchema, type BoardColumn, type BoardTarget, type TaskReview } from "@pi-desktop/protocol";
import type { DatabaseSync } from "node:sqlite";
import type { SessionRecord, SessionRepository, ThreadPatch } from "@pi-desktop/core";

type SessionRow = Omit<SessionRecord, "review" | "board" | "pinned" | "archived" | "preview" | "unreadVersion" | "parentThreadId" | "sourceEntryId"> & {
  taskReview: string | null;
  boardColumn: BoardColumn | null;
  boardPosition: number | null;
  pinned: number;
  archived: number;
  preview: string | null;
  unreadVersion: number | null;
  parentThreadId: string | null;
  sourceEntryId: string | null;
};
const columns = `id, project_id AS projectId, title, pinned, archived, updated_at AS updatedAt, cwd,
  session_file AS sessionFile, preview, parent_thread_id AS parentThreadId, source_entry_id AS sourceEntryId,
  task_review AS taskReview, board_column AS boardColumn, board_position AS boardPosition,
  CASE WHEN reply_version > read_version THEN reply_version END AS unreadVersion`;
const visibleThread = `project_id IS NULL OR EXISTS (
  SELECT 1 FROM projects WHERE projects.id = threads.project_id AND visible = 1
)`;

function toSession({ taskReview, boardColumn, boardPosition, pinned, archived, preview, unreadVersion, parentThreadId, sourceEntryId, ...row }: SessionRow): SessionRecord {
  return {
    ...row,
    review: taskReview ? taskReviewSchema.parse(JSON.parse(taskReview)) : undefined,
    board: boardColumn && boardPosition !== null ? { column: boardColumn, position: boardPosition } : undefined,
    pinned: Boolean(pinned),
    archived: Boolean(archived),
    preview: preview ?? undefined,
    unreadVersion: unreadVersion ?? undefined,
    parentThreadId: parentThreadId ?? undefined,
    sourceEntryId: parentThreadId ? sourceEntryId ?? undefined : undefined,
  };
}

export class SqliteSessions implements SessionRepository {
  constructor(private readonly db: DatabaseSync) {
    // Never replay a potentially delivered correction after a process restart.
    db.exec(`UPDATE threads SET task_review = json_set(task_review, '$.phase', 'interrupted',
      '$.revision', lower(hex(randomblob(16)))) WHERE task_review IS NOT NULL
      AND json_extract(task_review, '$.phase') IN ('reviewing', 'repairing')`);
  }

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

  insertThread(record: SessionRecord, boardColumn?: BoardColumn) {
    const row = this.db
      .prepare(
        `
      INSERT INTO threads (id, project_id, title, updated_at, cwd, session_file, preview, parent_thread_id, source_entry_id, task_review, board_column, board_position)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, $column, CASE WHEN $column IS NOT NULL THEN
        (SELECT COALESCE(MAX(board_position), -1) + 1 FROM threads WHERE board_column = $column) END)
      RETURNING ${columns}
    `,
      )
      .get(
        { $column: boardColumn ?? null },
        record.id,
        record.projectId,
        record.title,
        record.updatedAt,
        record.cwd,
        record.sessionFile,
        record.preview ?? null,
        record.parentThreadId ?? null,
        record.sourceEntryId ?? null,
        record.review ? JSON.stringify(record.review) : null,
      ) as SessionRow;
    return toSession(row);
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

  placeOnBoard(id: string, target: BoardTarget | null, review?: TaskReview) {
    if (!target) {
      this.db.prepare("UPDATE threads SET task_review = NULL, board_column = NULL, board_position = NULL WHERE id = ?").run(id);
      return;
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const { column, anchor } = target;
      this.db.prepare("UPDATE threads SET task_review = ? WHERE id = ?").run(review ? JSON.stringify(review) : null, id);
      if (!anchor && this.db.prepare("SELECT 1 FROM threads WHERE id = ? AND board_column = ?").get(id, column)) {
        this.db.exec("COMMIT");
        return;
      }
      const rows = this.db.prepare(
        "SELECT id FROM threads WHERE board_column = ? AND id != ? ORDER BY board_position, id"
      ).all(column, id);
      const index = anchor ? rows.findIndex(row => row.id === anchor.id) : rows.length;
      if (index < 0) throw new Error("Missing board position");
      rows.splice(index + Number(anchor?.position === "after"), 0, { id });
      const move = this.db.prepare("UPDATE threads SET board_column = ?, board_position = ? WHERE id = ?");
      rows.forEach((row, position) => move.run(column, position, row.id));
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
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
