import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { openDatabase } from "@pi-desktop/storage";
import { loadServerConfig } from "../dist/config.js";

delete process.env.PI_DESKTOP_CONFIG;
delete process.env.PI_DESKTOP_DB;

async function fixture(t) {
  const directory = await mkdtemp(join(tmpdir(), "pi-desktop-db-path-"));
  t.after(() => rm(directory, { force: true, recursive: true }));
  return {
    directory,
    legacy: join(directory, ".pi-desktop", "workspace.sqlite"),
    current: join(directory, ".pi", "pi-desktop.sqlite"),
  };
}

test("fresh installations use .pi and read pi-desktop.json", async (t) => {
  const { current, directory } = await fixture(t);
  assert.deepEqual(await loadServerConfig(directory), {
    databasePath: current,
    conversationWorkspaceRoot: join(directory, ".pi", "workspaces"),
  });
  openDatabase(current).close();
  const customRoot = join(directory, "test workspaces");
  await writeFile(
    join(directory, ".pi", "pi-desktop.json"),
    JSON.stringify({ conversationWorkspaceRoot: customRoot }),
  );
  assert.deepEqual(await loadServerConfig(directory), {
    databasePath: current,
    conversationWorkspaceRoot: customRoot,
  });
});

test("concurrent startups preserve committed WAL data and never overwrite the new database", async (t) => {
  const { current, directory, legacy } = await fixture(t);
  const old = openDatabase(legacy);
  try {
    old.exec(`
      PRAGMA wal_autocheckpoint = 0;
      PRAGMA wal_checkpoint(TRUNCATE);
      INSERT INTO projects (id, name, path) VALUES ('project', 'Original', '/projects/test');
      INSERT INTO threads (id, title, project_id, updated_at, cwd, session_file)
        VALUES ('thread', 'Original chat', 'project', 42, '/projects/test', '/sessions/original.jsonl');
      INSERT INTO settings (key, value) VALUES ('preference', 'original');
      BEGIN IMMEDIATE;
      UPDATE settings SET value = 'uncommitted' WHERE key = 'preference';
    `);
    assert.ok((await stat(`${legacy}-wal`)).size > 0);

    const started = await Promise.all(Array.from({ length: 3 }, () => loadServerConfig(directory)));
    assert.ok(started.every(({ databasePath }) => databasePath === current));
    assert.deepEqual(await readdir(dirname(current)), ["pi-desktop.sqlite"]);
    old.exec("ROLLBACK");
    const db = openDatabase(current);
    try {
      const project = db.prepare("SELECT name, path FROM projects").get();
      assert.deepEqual({ ...project }, { name: "Original", path: "/projects/test" });
      const chat = db.prepare("SELECT title, cwd, session_file FROM threads").get();
      assert.deepEqual(
        { ...chat },
        {
          title: "Original chat",
          cwd: "/projects/test",
          session_file: "/sessions/original.jsonl",
        },
      );
      const preference = "SELECT value FROM settings WHERE key = 'preference'";
      assert.equal(db.prepare(preference).get().value, "original");
      db.exec("UPDATE settings SET value = 'new preference' WHERE key = 'preference'");
      old.exec("UPDATE settings SET value = 'stale preference' WHERE key = 'preference'");
      assert.equal((await loadServerConfig(directory)).databasePath, current);
      assert.equal(db.prepare(preference).get().value, "new preference");
      assert.equal(old.prepare(preference).get().value, "stale preference");
    } finally {
      db.close();
    }
  } finally {
    old.close();
  }
});

test("a migration failure leaves the default destination empty and honors an explicit override", async (t) => {
  const { current, directory, legacy } = await fixture(t);
  await mkdir(dirname(legacy));
  await writeFile(legacy, "invalid SQLite database");
  await assert.rejects(loadServerConfig(directory), /pi-desktop\.sqlite/);
  await assert.rejects(stat(current), { code: "ENOENT" });
  assert.deepEqual(await readdir(dirname(current)), []);
  await stat(legacy);

  const override = join(directory, "explicit.sqlite");
  process.env.PI_DESKTOP_DB = override;
  try {
    assert.equal((await loadServerConfig(directory)).databasePath, override);
    const db = new DatabaseSync(override);
    db.close();
  } finally {
    delete process.env.PI_DESKTOP_DB;
  }
  await assert.rejects(stat(current), { code: "ENOENT" });
});
