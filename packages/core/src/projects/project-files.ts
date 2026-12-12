import { opendir, readdir, realpath, stat } from "node:fs/promises";
import { isAbsolute, relative, resolve, sep } from "node:path";
import { CoreError } from "../errors.js";

export async function projectPath(root: string, path: string) {
  const canonicalRoot = await realpath(root).catch(() => undefined);
  if (!canonicalRoot) throw new CoreError("NotFound", "文件不存在或无法访问", "fileUnavailable");
  const inside = (target: string) => {
    const name = relative(canonicalRoot, target);
    return name !== ".." && !name.startsWith(`..${sep}`) && !isAbsolute(name);
  };
  const requested = resolve(canonicalRoot, path);
  if (!inside(requested)) throw new CoreError("Conflict", "只能打开项目目录内的文件", "fileOutsideProject");
  const canonicalPath = await realpath(requested).catch(() => undefined);
  if (!canonicalPath) throw new CoreError("NotFound", "文件不存在或无法访问", "fileUnavailable");
  if (!inside(canonicalPath))
    throw new CoreError("Conflict", "只能打开项目目录内的文件", "fileOutsideProject");
  return canonicalPath;
}

export async function resolveProjectReference(root: string, path: string) {
  const resolved = await projectPath(root, path);
  const entry = await stat(resolved);
  if (!entry.isFile() && !entry.isDirectory())
    throw new CoreError("Conflict", "请选择项目中的普通文件或文件夹", "fileReferenceType");
  const name = relative(root, resolved).split(sep).join("/") || ".";
  return entry.isDirectory() ? `${name}/` : name;
}

export async function listProjectFiles(root: string, path: string) {
  const directory = await projectPath(root, path);
  const items = await readdir(directory, { withFileTypes: true }).catch(() => {
    throw new CoreError("Conflict", "无法读取此目录", "directoryUnreadable");
  });
  return items
    .filter((entry) => entry.name !== ".git" && (entry.isDirectory() || entry.isFile()))
    .map((entry) => ({
      name: entry.name,
      path: resolve(directory, entry.name),
      directory: entry.isDirectory(),
    }))
    .sort(
      (left, right) =>
        Number(right.directory) - Number(left.directory) || left.name.localeCompare(right.name),
    );
}

const bulkySearchDirectories = new Set(["node_modules", "dist", "build", "coverage", ".pnpm-store"]);

export async function searchProjectFiles(root: string, query: string, includeHidden = false) {
  const canonicalRoot = await projectPath(root, "");
  const pending = [canonicalRoot];
  const needle = query.replaceAll("\\", "/").toLocaleLowerCase();
  const matchPath = needle.includes("/");
  const entries: { name: string; path: string; relativePath: string; directory: boolean }[] = [];
  let visited = 0;
  let unreadable = false;
  const deadline = Date.now() + 2_000;
  const limited = () => visited >= 20_000 || entries.length >= 100 || Date.now() >= deadline;
  for (let index = 0; index < pending.length; index++) {
    if (limited()) break;
    const path = pending[index]!;
    const directory = await projectPath(canonicalRoot, path)
      .then((target) => (target === path ? opendir(target) : undefined))
      .catch(() => {
        if (index === 0) throw new CoreError("Conflict", "无法读取此目录", "directoryUnreadable");
        unreadable = true;
        return undefined;
      });
    if (!directory) continue;
    for await (const entry of directory) {
      visited++;
      if (
        entry.name !== ".git" &&
        (includeHidden || !entry.name.startsWith(".")) &&
        (entry.isDirectory() || entry.isFile())
      ) {
        const child = resolve(path, entry.name);
        const relativePath = relative(canonicalRoot, child).split(sep).join("/");
        if ((matchPath ? relativePath : entry.name).toLocaleLowerCase().includes(needle))
          entries.push({ name: entry.name, path: child, relativePath, directory: entry.isDirectory() });
        if (entry.isDirectory() && !bulkySearchDirectories.has(entry.name)) pending.push(child);
      }
      if (limited()) break;
    }
  }
  entries.sort(
    (left, right) =>
      Number(right.directory) - Number(left.directory) || left.relativePath.localeCompare(right.relativePath),
  );
  return { entries, limited: unreadable || limited() };
}
