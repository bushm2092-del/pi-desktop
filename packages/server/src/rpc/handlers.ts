import { timingSafeEqual } from "node:crypto";
import { copyFile, stat, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import {
  type Chat,
  type Projects,
  type Skills,
  type Sessions,
  type Terminals,
  getDefaultModel,
  getThreadModel,
  listModels,
  saveModelDefaults,
  probePage,
  exportFilename,
  exportSession,
  addMcp,
  listMcp,
  setMcpEnabled,
  sessionSettings,
  sessionUsage,
  listProjectFiles,
  projectPath,
  projectTrust,
  readProjectFile,
  readProjectPresentation,
  searchProjectFiles,
  writeProjectFile,
} from "@pi-desktop/core";
import { BusinessErrorCode, RpcError } from "@pi-desktop/protocol";
import type { SqlitePreferences } from "@pi-desktop/storage";
import { requireHost, type HostActions } from "../desktop/host-actions.js";
import type { Handlers } from "./dispatcher.js";
import type { mobilePairingHandlers } from "./mobile-pairing.js";
import type { modelProviderHandlers } from "./model-providers.js";
import type { ProjectFolders } from "./project-folders.js";

function matchesSecret(value: string, expected: Buffer) {
  const candidate = Buffer.from(value);
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function createHandlers(
  projects: Projects,
  sessions: Sessions,
  chat: Chat,
  terminals: Terminals,
  skills: Skills,
  preferences: SqlitePreferences,
  token: string,
  notifyReadChanged: () => void,
  notifyThreadChanged: (threadId: string) => void,
  notifyModelsChanged: () => void,
  modelProviders: ReturnType<typeof modelProviderHandlers>,
  mobilePairing: ReturnType<typeof mobilePairingHandlers>,
  projectFolders: ProjectFolders,
  host?: HostActions,
  nativeFolderToken?: string,
): Handlers {
  const expected = Buffer.from(token);
  const nativeSecret = nativeFolderToken ? Buffer.from(nativeFolderToken) : undefined;
  let modelDefaultsWrite = Promise.resolve();
  const resourceContext = (projectId: string | null, threadId?: string) => {
    const thread = threadId ? sessions.require(threadId) : undefined;
    if (thread && projectId !== null && thread.projectId !== projectId) {
      throw new RpcError(BusinessErrorCode.Conflict, "会话的项目已改变", { issue: "threadProjectChanged" });
    }
    const resolvedProjectId = thread ? thread.projectId : projectId;
    const cwd = thread ? thread.cwd : sessions.directory(resolvedProjectId);
    return {
      cwd,
      projectId: resolvedProjectId,
      projectTrusted: resolvedProjectId !== null && sessionSettings(cwd).isProjectTrusted(),
    };
  };
  const resourceTarget = (scope: "user" | "project", projectId: string | null, threadId?: string) => {
    if (scope === "user") return resourceContext(null);
    const context = resourceContext(projectId, threadId);
    if (!context.projectId) {
      throw new RpcError(BusinessErrorCode.Conflict, "请先选择项目", { issue: "projectRequired" });
    }
    if (!context.projectTrusted) {
      throw new RpcError(BusinessErrorCode.Conflict, "项目未受信任", { issue: "projectResourceUntrusted" });
    }
    return context;
  };
  const directoryFor = (projectId: string | null, threadId?: string) => {
    const thread = threadId ? sessions.require(threadId) : undefined;
    if (thread && thread.projectId !== projectId) {
      throw new RpcError(BusinessErrorCode.Conflict, "会话的项目已改变", { issue: "threadProjectChanged" });
    }
    const project = projectId ? projects.require(projectId) : undefined;
    if (thread) return thread.cwd;
    if (project) return project.path;
    throw new RpcError(BusinessErrorCode.Conflict, "请选择项目或会话", { issue: "projectContextMissing" });
  };
  const resolveFile = async (directory: string, path: string) => {
    const resolved = await projectPath(directory, path);
    const info = await stat(resolved).catch(() => undefined);
    if (!info) throw new RpcError(BusinessErrorCode.NotFound, "文件不存在或无法读取", { issue: "fileUnreadable" });
    if (!info.isFile())
      throw new RpcError(BusinessErrorCode.Conflict, "只能打开普通文件", { issue: "filePreviewType" });
    return resolved;
  };
  return {
    "system.initialize": ({ token: provided, nativeFolderToken }, { connection }) => {
      if (connection.remote || !matchesSecret(provided, expected)) {
        throw new RpcError(BusinessErrorCode.Unauthorized, "连接凭证无效，请重新打开 Pi Desktop", { issue: "invalidWorkspaceCredentials" });
      }
      connection.initialized = true;
      connection.nativeFolders = Boolean(host && nativeSecret && matchesSecret(nativeFolderToken ?? "", nativeSecret));
      return { nativeFolders: connection.nativeFolders };
    },
    ...modelProviders,
    ...mobilePairing,
    "settings.get": () => preferences.get(),
    "settings.update": (patch) => preferences.update(patch),
    "workspace.get": () => preferences.getView(),
    "workspace.update": (patch) => {
      preferences.updateView(patch);
      return {};
    },
    "projects.list": () => projects.list(),
    "projects.create": async ({ name, path, folder }) => {
      if (folder && (await projectFolders.resolve(folder)) !== path) {
        throw new RpcError(BusinessErrorCode.NotFound, "所选目录已改变", { issue: "projectDirectoryUnavailable" });
      }
      return projects.create(name, path);
    },
    "projects.update": ({ id, ...patch }) => projects.update(id, patch),
    "projects.remove": ({ id }) => {
      projects.remove(id);
      return {};
    },
    "projects.reorder": ({ ids }) => {
      projects.reorder(ids);
      return {};
    },
    "projects.reveal": async ({ id }, { connection }) => {
      await requireHost(connection.remote ? undefined : host).reveal(projects.require(id).path);
      return {};
    },
    "projects.trust": ({ projectId, threadId, trusted }, { connection }) => {
      const context = resourceContext(projectId, threadId);
      if (!context.projectId) throw new RpcError(BusinessErrorCode.Conflict, "请先选择项目", { issue: "projectRequired" });
      if (trusted !== undefined && connection.remote) {
        throw new RpcError(BusinessErrorCode.Unauthorized, "只能在运行 Pi 的主机上修改项目信任");
      }
      return projectTrust(context.cwd, trusted);
    },
    "folders.pick": async (_params, { connection }) => ({
      path: await requireHost(connection.nativeFolders ? host : undefined).pickFolder(),
    }),
    "folders.roots": () => projectFolders.listRoots(),
    "folders.list": (folder) => projectFolders.list(folder),
    "partitions.list": () => projects.partitions(),
    "threads.list": async () => (await sessions.list()).map((thread) =>
      chat.isRunning(thread.id) ? { ...thread, running: true as const } : thread,
    ),
    "threads.markRead": (params, { afterReply }) => {
      const changed = params.scope === "all"
        ? sessions.markAllRead()
        : sessions.markRead(params.threadId, params.version);
      if (changed) afterReply(notifyReadChanged);
      return {};
    },
    "threads.create": ({ projectId }) => sessions.create(projectId),
    "threads.createSideChat": ({ threadId, entryId }, { afterReply }) => {
      const thread = sessions.createSideChat(threadId, entryId);
      afterReply(() => notifyThreadChanged(threadId));
      return thread;
    },
    "threads.update": ({ id, ...patch }) => {
      if (patch.archived) chat.assertIdle(id);
      return sessions.update(id, patch);
    },
    "threads.delete": async ({ id }) => {
      chat.assertIdle(id);
      await sessions.delete(id);
      return {};
    },
    "threads.history": (params) => chat.history(params),
    "threads.messages": ({ threadId }) => chat.messages(threadId),
    "threads.model": ({ threadId }) => getThreadModel(sessions.require(threadId)),
    "threads.fork": ({ threadId, entryId }) => chat.fork(threadId, entryId),
    "threads.clone": ({ threadId }) => chat.clone(threadId),
    "threads.tree": ({ threadId }) => chat.tree(threadId),
    "threads.navigate": ({ threadId, entryId }, { afterReply }) => {
      const result = chat.navigate(threadId, entryId);
      afterReply(() => notifyThreadChanged(threadId));
      return result;
    },
    "threads.compact": async ({ threadId, instructions }) => {
      const compacting = chat.compact(threadId, instructions);
      notifyThreadChanged(threadId);
      try {
        return await compacting;
      } finally {
        notifyThreadChanged(threadId);
      }
    },
    "threads.usage": ({ threadId }) => sessionUsage(sessions.require(threadId)),
    "threads.export": async ({ threadId, format, native }, { connection }) => {
      const record = sessions.require(threadId);
      const filename = exportFilename(record.title, format);
      if (!native) return { filename, content: await exportSession(record, format), canceled: false };
      const path = await requireHost(connection.remote ? undefined : host).saveFile(filename);
      if (!path) return { filename, canceled: true };
      await writeFile(path, await exportSession(record, format));
      return { filename, canceled: false };
    },
    "threads.move": ({ threadId, projectId }) => {
      chat.assertIdle(threadId);
      return sessions.move(threadId, projectId);
    },
    "threads.reorder": ({ ids }) => {
      sessions.reorder(ids);
      return {};
    },
    "threads.archiveMany": ({ ids }) => {
      ids.forEach((id) => chat.assertIdle(id));
      sessions.archiveMany(ids);
      return {};
    },
    "files.list": ({ projectId, threadId, path }) => listProjectFiles(directoryFor(projectId, threadId), path),
    "files.root": async ({ projectId, threadId }) => ({ path: await projectPath(directoryFor(projectId, threadId), "") }),
    "files.search": ({ projectId, threadId, query, includeHidden }) => searchProjectFiles(directoryFor(projectId, threadId), query, includeHidden),
    "files.reveal": async ({ projectId, threadId, path }, { connection }) => {
      const desktop = requireHost(connection.nativeFolders && !connection.remote ? host : undefined);
      await desktop.reveal(await projectPath(directoryFor(projectId, threadId), path));
      return {};
    },
    "files.openTargets": async (_params, { connection }) => {
      const desktop = requireHost(connection.nativeFolders && !connection.remote ? host : undefined);
      return { apps: await desktop.listOpenApplications(), preferred: preferences.getOpenApplication() };
    },
    "files.openIn": async ({ projectId, threadId, path, app, location }, { connection }) => {
      const desktop = requireHost(connection.nativeFolders && !connection.remote ? host : undefined);
      await desktop.openInApplication(await projectPath(directoryFor(projectId, threadId), path), app, location);
      preferences.setOpenApplication(app);
      return {};
    },
    "files.resolve": async ({ projectId, threadId, path }) => ({
      path: await resolveFile(directoryFor(projectId, threadId), path),
    }),
    "files.saveAs": async ({ projectId, threadId, path }, { connection }) => {
      const desktop = requireHost(connection.nativeFolders && !connection.remote ? host : undefined);
      const directory = directoryFor(projectId, threadId);
      const source = await resolveFile(directory, path);
      const destination = await desktop.saveFile(basename(source));
      if (!destination) return { canceled: true };
      const currentSource = await resolveFile(directory, path);
      try {
        await copyFile(currentSource, destination);
      } catch {
        throw new RpcError(BusinessErrorCode.Conflict, "无法另存此文件", { issue: "fileSaveFailed" });
      }
      return { canceled: false };
    },
    "files.read": ({ projectId, threadId, path }) => readProjectFile(directoryFor(projectId, threadId), path),
    "files.readPresentation": ({ projectId, threadId, path, offset, revision }) =>
      readProjectPresentation(directoryFor(projectId, threadId), path, offset, revision),
    "files.write": ({ projectId, threadId, path, content, revision }) =>
      writeProjectFile(directoryFor(projectId, threadId), path, content, revision),
    "skills.list": ({ projectId, threadId }) => skills.list(resourceContext(projectId, threadId)),
    "composer.commands": ({ projectId, threadId }) => skills.commands(resourceContext(projectId, threadId)),
    "skills.add": async ({ projectId, threadId, ...skill }) => {
      await skills.add(resourceTarget(skill.scope, projectId, threadId), skill);
      return {};
    },
    "skills.setEnabled": async ({ projectId, threadId, name, enabled }) => {
      await skills.setEnabled({ ...resourceContext(projectId, threadId), name, enabled });
      return {};
    },
    "mcp.list": ({ projectId, threadId }) => {
      const { cwd, projectTrusted } = resourceContext(projectId, threadId);
      return listMcp(cwd, projectTrusted, preferences.get().codeModeEnabled);
    },
    "mcp.add": async ({ projectId, threadId, ...server }) => {
      const { cwd } = resourceTarget(server.scope, projectId, threadId);
      await addMcp(cwd, server);
      return {};
    },
    "mcp.setEnabled": async ({ projectId, threadId, ...server }) => {
      const { cwd, projectTrusted } = resourceContext(projectId, threadId);
      await setMcpEnabled(cwd, projectTrusted, server);
      return {};
    },
    "models.list": () => listModels(),
    "models.default": ({ projectId }) => getDefaultModel(projectId === null ? undefined : sessions.directory(projectId)),
    "models.updateDefault": async ({ projectId, change }, { afterReply }) => {
      const directory = projectId === null ? undefined : sessions.directory(projectId);
      const write = modelDefaultsWrite.then(() => saveModelDefaults(change));
      modelDefaultsWrite = write.catch(() => {});
      await write;
      const model = await getDefaultModel(directory);
      afterReply(notifyModelsChanged);
      return model;
    },
    "chat.send": async (params, { afterReply, connection }) => {
      const { result, start } = await chat.prepare(params, undefined, connection.nativeFolders && !connection.remote ? host?.browser : undefined);
      afterReply(start);
      return result;
    },
    "chat.enqueue": async (params, { afterReply, connection }) => {
      const start = await chat.enqueue(params, connection.nativeFolders && !connection.remote ? host?.browser : undefined);
      if (start) afterReply(start);
      return {};
    },
    "chat.regenerate": async (params, { afterReply, connection }) => {
      const { result, start } = await chat.regenerate(params, connection.nativeFolders && !connection.remote ? host?.browser : undefined);
      afterReply(start);
      return result;
    },
    "browser.probe": ({ url }) => probePage(url),
    "terminal.open": ({ threadId, ...options }, { connection }) =>
      terminals.open(connection.id, threadId ? { ...options, cwd: sessions.require(threadId).cwd } : options),
    "terminal.input": ({ terminalId, data }, { connection }) => {
      terminals.input(connection.id, terminalId, data);
      return {};
    },
    "terminal.resize": ({ terminalId, cols, rows }, { connection }) => {
      terminals.resize(connection.id, terminalId, cols, rows);
      return {};
    },
    "terminal.close": ({ terminalId }, { connection }) => {
      terminals.close(connection.id, terminalId);
      return {};
    },
    "chat.stop": async ({ threadId }) => {
      await chat.stop(threadId);
      return {};
    },
  };
}
