import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { workspaceDatabasePath } from "./database-path.js";

export async function loadServerConfig(userDirectory = homedir()) {
  const appDirectory = join(userDirectory, ".pi");
  return { databasePath: await workspaceDatabasePath(userDirectory), ...readWorkspaceConfig(appDirectory) };
}

function readWorkspaceConfig(appDirectory: string) {
  const override = process.env.PI_DESKTOP_CONFIG || undefined;
  if (override && !isAbsolute(override)) throw new Error("PI_DESKTOP_CONFIG 必须是配置文件的绝对路径");
  const path = override ?? join(appDirectory, "pi-desktop.json");
  const defaultRoot = join(appDirectory, "workspaces");
  let config: unknown;
  try {
    config = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    if (!override && (error as NodeJS.ErrnoException).code === "ENOENT")
      return { conversationWorkspaceRoot: defaultRoot };
    throw new Error(`无法读取 Pi Desktop 配置文件 ${path}`, { cause: error });
  }
  if (typeof config !== "object" || config === null || Array.isArray(config)) {
    throw new Error(`Pi Desktop 配置文件必须包含一个 JSON 对象 ${path}`);
  }
  const absoluteDirectory = (value: unknown): value is string =>
    typeof value === "string" && !value.includes("\0") && isAbsolute(value);
  const conversationWorkspaceRoot =
    "conversationWorkspaceRoot" in config ? config.conversationWorkspaceRoot : defaultRoot;
  if (!absoluteDirectory(conversationWorkspaceRoot)) {
    throw new Error(`Pi Desktop 配置文件中的 conversationWorkspaceRoot 必须是目录的绝对路径 ${path}`);
  }
  const projectBrowseRoots = "projectBrowseRoots" in config ? config.projectBrowseRoots : undefined;
  if (
    projectBrowseRoots !== undefined &&
    (!Array.isArray(projectBrowseRoots) ||
      projectBrowseRoots.length > 32 ||
      !projectBrowseRoots.every(absoluteDirectory))
  ) {
    throw new Error(
      `Pi Desktop 配置文件中的 projectBrowseRoots 必须是目录绝对路径的数组（最多 32 个） ${path}`,
    );
  }
  return {
    conversationWorkspaceRoot: resolve(conversationWorkspaceRoot),
    ...(projectBrowseRoots && {
      projectBrowseRoots: projectBrowseRoots.map((root: string) => resolve(root)),
    }),
  };
}
