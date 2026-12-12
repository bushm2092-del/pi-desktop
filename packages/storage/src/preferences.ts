import type { DatabaseSync } from "node:sqlite";
import {
  defaultWorkspacePreferences,
  defaultWorkspaceView,
  openApplicationIdSchema,
  workspacePreferencesSchema,
  workspaceViewSchema,
  type WorkspacePreferences,
  type WorkspaceView,
  type OpenApplicationId,
} from "@pi-desktop/protocol";

const key = "workspace_preferences";
const viewKey = "workspace_view";
const openApplicationKey = "desktop_open_application";

export class SqlitePreferences {
  constructor(private readonly db: DatabaseSync) {}

  get(): WorkspacePreferences {
    return workspacePreferencesSchema.safeParse(this.read(key)).data ?? defaultWorkspacePreferences;
  }

  getView(): WorkspaceView {
    return workspaceViewSchema.safeParse(this.read(viewKey)).data ?? defaultWorkspaceView;
  }

  getOpenApplication() {
    return openApplicationIdSchema.safeParse(this.read(openApplicationKey)).data ?? null;
  }

  setOpenApplication(app: OpenApplicationId) {
    this.updateSetting(openApplicationKey, () => app);
  }

  updateView(patch: Partial<WorkspaceView>) {
    this.updateSetting(viewKey, () => {
      const view = this.getView();
      return {
        activeThreadId: patch.activeThreadId === undefined ? view.activeThreadId : patch.activeThreadId,
        modelChoices: { ...view.modelChoices, ...patch.modelChoices },
        readingPositions: { ...view.readingPositions, ...patch.readingPositions },
      } satisfies WorkspaceView;
    });
  }

  private read(setting: string): unknown {
    const row = this.db.prepare("SELECT value FROM settings WHERE key = ?").get(setting) as
      { value: string } | undefined;
    if (!row) return undefined;
    try {
      return JSON.parse(row.value);
    } catch {
      return undefined;
    }
  }

  update(patch: Partial<WorkspacePreferences>) {
    return this.updateSetting(key, () => ({ ...this.get(), ...patch }));
  }

  private updateSetting<Value>(setting: string, next: () => Value): Value {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const value = next();
      this.db
        .prepare(
          "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        )
        .run(setting, JSON.stringify(value));
      this.db.exec("COMMIT");
      return value;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
}
