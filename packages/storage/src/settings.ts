import type { DatabaseSync } from "node:sqlite";

export function getSetting(db: DatabaseSync, key: string) {
  return (db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined)
    ?.value;
}

export function setSetting(db: DatabaseSync, key: string, value: string) {
  db.prepare(
    "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(key, value);
}

export function getOrCreateSetting(db: DatabaseSync, key: string, create: () => string) {
  const select = db.prepare("SELECT value FROM settings WHERE key = ?");
  const existing = select.get(key) as { value: string } | undefined;
  if (existing) return existing.value;

  db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)").run(key, create());
  const setting = select.get(key) as { value: string };
  return setting.value;
}
