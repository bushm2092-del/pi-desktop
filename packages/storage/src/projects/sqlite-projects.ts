import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { ProjectPatch, ProjectRepository } from "@pi-desktop/core";
import type { Project } from "@pi-desktop/protocol";

type ProjectRow = Omit<Project, "pinned"> & { pinned: number };

function toProject(row: ProjectRow): Project {
  return { ...row, pinned: Boolean(row.pinned) };
}

export class SqliteProjects implements ProjectRepository {
  constructor(private readonly db: DatabaseSync) {}

  listProjects() {
    const rows = this.db
      .prepare("SELECT id, name, path, pinned, partition FROM projects WHERE visible = 1 ORDER BY sort_order NULLS FIRST, rowid DESC")
      .all() as ProjectRow[];
    return rows.map(toProject);
  }

  getProject(id: string) {
    const row = this.db
      .prepare("SELECT id, name, path, pinned, partition FROM projects WHERE id = ? AND visible = 1")
      .get(id) as ProjectRow | undefined;
    return row && toProject(row);
  }

  createProject(name: string, path: string) {
    const row = this.db
      .prepare(
        `
      INSERT INTO projects (id, name, path) VALUES (?, ?, ?)
      ON CONFLICT(path) DO UPDATE SET visible = 1, name = excluded.name WHERE visible = 0
      RETURNING id, name, path, pinned, partition
    `,
      )
      .get(randomUUID(), name, path) as ProjectRow | undefined;
    return row && toProject(row);
  }

  updateProject(id: string, patch: ProjectPatch) {
    const row = this.db
      .prepare(
        `
      UPDATE projects SET
        name = COALESCE(?, name),
        pinned = COALESCE(?, pinned),
        partition = CASE WHEN ? = 1 THEN ? ELSE partition END
      WHERE id = ? RETURNING id, name, path, pinned, partition
    `,
      )
      .get(
        patch.name ?? null,
        patch.pinned === undefined ? null : Number(patch.pinned),
        Number(patch.partition !== undefined),
        patch.partition ?? null,
        id,
      ) as ProjectRow;
    return toProject(row);
  }

  removeProject(id: string) {
    this.db.prepare("UPDATE projects SET visible = 0 WHERE id = ?").run(id);
  }

  reorderProjects(ids: readonly string[]) {
    const update = this.db.prepare("UPDATE projects SET sort_order = ? WHERE id = ?");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db.exec("UPDATE projects SET sort_order = NULL WHERE sort_order IS NOT NULL");
      ids.forEach((id, index) => update.run(index, id));
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  listPartitions() {
    const rows = this.db
      .prepare(
        "SELECT DISTINCT partition FROM projects WHERE visible = 1 AND partition IS NOT NULL ORDER BY partition",
      )
      .all() as { partition: string }[];
    return rows.map((row) => row.partition);
  }
}
