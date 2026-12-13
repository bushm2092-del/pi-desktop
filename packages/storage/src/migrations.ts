import type { DatabaseSync } from "node:sqlite";

const migrations = [
  `
    CREATE TABLE projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      path TEXT NOT NULL UNIQUE,
      pinned INTEGER NOT NULL DEFAULT 0,
      partition TEXT,
      visible INTEGER NOT NULL DEFAULT 1
    ) STRICT;
    CREATE TABLE threads (
      id TEXT PRIMARY KEY,
      project_id TEXT REFERENCES projects(id),
      title TEXT NOT NULL,
      pinned INTEGER NOT NULL DEFAULT 0,
      archived INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL,
      cwd TEXT NOT NULL,
      session_file TEXT UNIQUE
    ) STRICT;
    CREATE INDEX threads_by_project ON threads(project_id, updated_at);
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
  `,
  "ALTER TABLE threads ADD COLUMN sort_order INTEGER",
  `
    ALTER TABLE threads ADD COLUMN preview TEXT;
    ALTER TABLE threads ADD COLUMN reply_version INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE threads ADD COLUMN read_version INTEGER NOT NULL DEFAULT 0;
  `,
  "ALTER TABLE projects ADD COLUMN sort_order INTEGER",
  `
    ALTER TABLE threads ADD COLUMN parent_thread_id TEXT REFERENCES threads(id) ON DELETE SET NULL;
    ALTER TABLE threads ADD COLUMN source_entry_id TEXT;
    CREATE INDEX threads_by_parent ON threads(parent_thread_id);
  `,
  `
    ALTER TABLE threads ADD COLUMN board_column TEXT;
    ALTER TABLE threads ADD COLUMN board_position INTEGER;
    CREATE INDEX threads_by_board ON threads(board_column, board_position) WHERE board_column IS NOT NULL;
  `,
  "ALTER TABLE threads ADD COLUMN task_review TEXT",
];

export function migrate(db: DatabaseSync) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const state = db.prepare("PRAGMA user_version").get() as { user_version: number };
    if (state.user_version > migrations.length) throw new Error("数据库版本高于当前应用支持的版本");
    for (const migration of migrations.slice(state.user_version)) db.exec(migration);
    db.exec(`PRAGMA user_version = ${migrations.length}; COMMIT;`);
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
