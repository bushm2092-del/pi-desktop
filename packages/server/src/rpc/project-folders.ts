import { constants } from "node:fs";
import { access, lstat, readdir, realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, isAbsolute, join, parse, relative, sep } from "node:path";
import { BusinessErrorCode, folderSegmentSchema, RpcError, type ProjectFolder } from "@pi-desktop/protocol";

const defaultDirectories = [
  "Projects",
  "projects",
  "Developer",
  "Documents",
  "Desktop",
  "workspace",
  "workspaces",
];
const privateDirectories = new Set([
  "appdata",
  "application data",
  "application support",
  "credentials",
  "keychains",
  "library",
  "node_modules",
  "programdata",
  "secrets",
  "system volume information",
  "windows",
]);

function browseable(name: string) {
  return (
    folderSegmentSchema.safeParse(name).success &&
    !name.startsWith("$") &&
    !privateDirectories.has(name.toLowerCase()) &&
    (process.platform !== "win32" || !/[:*?"<>|]|[. ]$/.test(name))
  );
}

const unavailable = () =>
  new RpcError(BusinessErrorCode.NotFound, "目录不存在或超出可浏览范围", {
    issue: "projectDirectoryUnavailable",
  });

const unreadable = () =>
  new RpcError(BusinessErrorCode.Unavailable, "无法读取此目录", { issue: "directoryUnreadable" });

export class ProjectFolders {
  private readonly roots: string[];

  constructor(roots: string[] | undefined, home = homedir()) {
    this.roots = roots ?? defaultDirectories.map((name) => join(home, name));
  }

  async listRoots() {
    const paths = await Promise.all(this.roots.map((_, root) => this.canonicalRoot(root)));
    const unique = new Set<string>();
    return paths.flatMap((path, root) => {
      if (!path || unique.has(path)) return [];
      unique.add(path);
      return [{ root, name: basename(path), path }];
    });
  }

  async list(folder: ProjectFolder) {
    const path = await this.resolve(folder);
    const entries = await readdir(path, { withFileTypes: true }).catch(() => {
      throw unreadable();
    });
    // Discard results if a directory was replaced by a link while it was being read.
    if ((await this.resolve(folder)) !== path) throw unavailable();
    const directories = entries
      .filter((entry) => entry.isDirectory() && browseable(entry.name))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));
    return { path, directories };
  }

  async resolve(folder: ProjectFolder) {
    const root = await this.canonicalRoot(folder.root);
    if (!root || !folder.segments.every(browseable)) throw unavailable();
    let path = root;
    for (const name of folder.segments) {
      path = join(path, name);
      if (!(await lstat(path).catch(() => undefined))?.isDirectory()) throw unavailable();
    }
    const canonical = await realpath(path).catch(() => undefined);
    // Every segment must resolve to the same path beneath the trusted root.
    if (!canonical || relative(root, canonical) !== folder.segments.join(sep)) throw unavailable();
    await access(canonical, constants.R_OK | constants.X_OK).catch(() => {
      throw unreadable();
    });
    return canonical;
  }

  private async canonicalRoot(index: number) {
    const root = this.roots[index];
    if (!root || !isAbsolute(root)) return;
    try {
      if (!(await lstat(root)).isDirectory()) return;
      const path = await realpath(root);
      const relativePath = relative(parse(path).root, path);
      if (!relativePath || !relativePath.split(sep).every(browseable)) return;
      await access(path, constants.R_OK | constants.X_OK);
      return path;
    } catch {
      return;
    }
  }
}
