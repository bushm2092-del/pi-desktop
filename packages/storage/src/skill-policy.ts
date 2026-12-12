import type { DatabaseSync } from "node:sqlite";
import type { SkillPolicyRepository, SkillScope } from "@pi-desktop/core";

const key = "skill_disable_policy";

interface StoredPolicy {
  user: string[];
  projects: Record<string, string[]>;
}

const empty = (): StoredPolicy => ({ user: [], projects: {} });

function names(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

export class SqliteSkillPolicy implements SkillPolicyRepository {
  constructor(private readonly db: DatabaseSync) {}

  getDisabled(scope: SkillScope, projectId: string | null): ReadonlySet<string> {
    const policy = this.read();
    return new Set(scope === "user" ? policy.user : projectId ? (policy.projects[projectId] ?? []) : []);
  }

  setEnabled(scope: SkillScope, projectId: string | null, name: string, enabled: boolean) {
    if (scope === "project" && !projectId) throw new Error("项目级技能缺少项目上下文");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const policy = this.read();
      const disabled = new Set(scope === "user" ? policy.user : policy.projects[projectId!]);
      if (enabled) disabled.delete(name);
      else disabled.add(name);
      if (scope === "user") {
        policy.user = [...disabled];
      } else if (disabled.size) {
        policy.projects[projectId!] = [...disabled];
      } else {
        delete policy.projects[projectId!];
      }
      this.db
        .prepare(
          "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        )
        .run(key, JSON.stringify(policy));
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  private read(): StoredPolicy {
    const row = this.db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as
      { value: string } | undefined;
    if (!row) return empty();
    try {
      const value = JSON.parse(row.value) as { user?: unknown; projects?: unknown };
      const projects =
        value.projects && typeof value.projects === "object" && !Array.isArray(value.projects)
          ? Object.fromEntries(
              Object.entries(value.projects).flatMap(([projectId, disabled]) => {
                const list = names(disabled);
                return list.length ? [[projectId, list] as const] : [];
              }),
            )
          : {};
      return { user: names(value.user), projects };
    } catch {
      return empty();
    }
  }
}
