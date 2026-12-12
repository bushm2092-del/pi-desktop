import { chmod, link, lstat, mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";

export async function workspaceDatabasePath(userDirectory: string) {
  if (process.env.PI_DESKTOP_DB) return resolve(process.env.PI_DESKTOP_DB);
  const path = join(userDirectory, ".pi", "pi-desktop.sqlite");
  const legacy = join(userDirectory, ".pi-desktop", "workspace.sqlite");
  try {
    if (!(await hasDatabase(path)) && (await hasDatabase(legacy))) {
      await migrateDatabase(legacy, path);
    }
  } catch (error) {
    throw new Error(`无法准备 Pi Desktop 数据库 ${path}。请检查该目录和旧数据库路径 ${legacy}。`, {
      cause: error,
    });
  }
  return path;
}

async function hasDatabase(path: string) {
  const entry = await lstat(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
  if (!entry) return false;
  const file = entry.isSymbolicLink() ? await stat(path) : entry;
  if (!file.isFile()) throw new Error(`数据库路径必须指向文件 ${path}`);
  return true;
}

async function migrateDatabase(legacy: string, path: string) {
  const parent = dirname(path);
  await mkdir(parent, { recursive: true, mode: 0o700 });
  const staging = await mkdtemp(join(parent, ".pi-desktop-db-"));
  try {
    const snapshot = join(staging, "snapshot.sqlite");
    const source = new DatabaseSync(legacy, { readOnly: true });
    try {
      // The online backup includes committed pages from the old database's WAL.
      await backup(source, snapshot);
    } finally {
      source.close();
    }
    await chmod(snapshot, 0o600);
    try {
      // Publish the complete snapshot atomically without replacing a competing startup's database.
      await link(snapshot, path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST" || !(await hasDatabase(path))) throw error;
    }
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}
