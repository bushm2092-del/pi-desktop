import { timingSafeEqual } from "node:crypto";
import { copyFile, stat, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import {
  PackageService,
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
import { type NotificationParams, BusinessErrorCode, RpcError } from "@pi-desktop/protocol";
import type { SqlitePreferences } from "@pi-desktop/storage";
import { requireHost, type HostActions } from "../desktop/host-actions.js";
import type { ConnectionState, Handlers } from "./dispatcher.js";
import type { mobilePairingHandlers } from "./mobile-pairing.js";
import type { modelProviderHandlers } from "./model-providers.js";
import type { ProjectFolders } from "./project-folders.js";

export function extensionAudience(connection: ConnectionState): "remote" | "desktop" | "web" {
  return connection.remote ? "remote" : connection.nativeFolders ? "desktop" : "web";
}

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
  notifyBoardChanged: () => void,
  notifyThreadChanged: (threadId: string) => void,
  registered: (threadId: string) => void,
  replaced: (peer: string, from: string, threadId: string, draft?: string) => void,
  notifyModelsChanged: () => void,
  packagesChanged: (projectId: string | null) => void,
  progress: (data: NotificationParams<"packages.progress">) => void,
  modelProviders: ReturnType<typeof modelProviderHandlers>,
  mobilePairing: ReturnType<typeof mobilePairingHandlers>,
  projectFolders: ProjectFolders,
  host?: HostActions,
  nativeFolderToken?: string,
): Handlers {
  const packages = new PackageService();
  const expected = Buffer.from(token);
  const hostFor = (connection: ConnectionState) => ({
    registered,
    changed: notifyThreadChanged,
    replaced: (from: string, threadId: string, draft?: string) => {
      notifyThreadChanged(threadId);
      replaced(connection.id, from, threadId, draft);
    },
    audience: extensionAudience(connection),
    browser: connection.nativeFolders && !connection.remote ? host?.browser : undefined,
  });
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
        throw new RpcError(BusinessErrorCode.Unauthorized, "连接凭证无效，请重新打开 Pi Desktop", {
          issue: "invalidWorkspaceCredentials",
        });
      }
      connection.initialized = true;
      connection.nativeFolders = Boolean(host && nativeSecret && matchesSecret(nativeFolderToken ?? "", nativeSecret));
      return { nativeFolders: connection.nativeFolders };
    },
    "packages.catalog": (params) => packages.catalog(params),
    "packages.detail": ({ name }) => packages.detail(name),
    "packages.downloads": ({ name }) => packages.downloads(name),
    "packages.installed": ({ projectId, check }) => packages.installed(resourceContext(projectId), check),
    "packages.change": async (params) => {
      const context = resourceTarget(params.scope, params.projectId);
      const result = await packages.change(context, params, (running) =>
        progress({ ...params, projectId: context.projectId, running }),
      );
      chat.invalidateResources(context.projectId ?? undefined);
      packagesChanged(context.projectId);
      return result;
    },
    "extensions.editorMode": ({ threadId, id, terminal }, { connection }) => {
      chat.runtimes.components(threadId, extensionAudience(connection))?.mode(id, terminal);
      return {};
    },
    "extensions.key": ({ threadId, id, data }, { connection }) => {
      const ui = chat.runtimes.components(threadId, extensionAudience(connection));
      return { data: ui ? ui.key(id, data) : data };
    },
    "extensions.suggest": async ({ threadId, id, text, cursor, force }, { connection }) =>
      chat.runtimes.components(threadId, extensionAudience(connection))?.suggest(id, text, cursor, force) ?? null,
    "extensions.applySuggestion": ({ threadId, id, index }, { connection }) =>
      chat.runtimes.components(threadId, extensionAudience(connection))?.completion.apply(id, index) ?? null,
    "extensions.input": ({ threadId, id, data }, { connection }) =>
      chat.runtimes.components(threadId, extensionAudience(connection))?.input(id, data) ?? {},
    "extensions.viewport": ({ threadId, columns, rows }, { connection }) => {
      chat.runtimes.components(threadId, extensionAudience(connection))?.resize(columns, rows);
      return {};
    },
    "extensions.draft": ({ threadId, text, cursor, ack }, { connection }) => {
      chat.runtimes.components(threadId, extensionAudience(connection))?.sync(text, cursor, ack);
      return {};
    },
    "extensions.state": (_, { connection }) => chat.runtimes.state(extensionAudience(connection)),
    "extensions.respond": (params, { connection }) => chat.runtimes.respond(extensionAudience(connection), params),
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
    "projects.remove": ({ id }) =>
      chat.release(sessions.projectThreadIds(id), () => {
        projects.remove(id);
        return {};
      }),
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
      if (!context.projectId)
        throw new RpcError(BusinessErrorCode.Conflict, "请先选择项目", { issue: "projectRequired" });
      if (trusted !== undefined && connection.remote) {
        throw new RpcError(BusinessErrorCode.Unauthorized, "只能在运行 Pi 的主机上修改项目信任");
      }
      const current = projectTrust(context.cwd);
      if (trusted === undefined || current.trusted === trusted) return current;
      return chat.release(sessions.projectThreadIds(context.projectId), () => projectTrust(context.cwd, trusted));
    },
    "folders.pick": async (_params, { connection }) => ({
      path: await requireHost(connection.nativeFolders ? host : undefined).pickFolder(),
    }),
    "folders.roots": () => projectFolders.listRoots(),
    "folders.list": (folder) => projectFolders.list(folder),
    "partitions.list": () => projects.partitions(),
    "threads.list": async () =>
      (await sessions.list()).map((thread) =>
        chat.isRunning(thread.id) ? { ...thread, running: true as const } : thread,
      ),
    "threads.markRead": (params, { afterReply }) => {
      const changed =
        params.scope === "all" ? sessions.markAllRead() : sessions.markRead(params.threadId, params.version);
      if (changed) afterReply(notifyReadChanged);
      return {};
    },
    "threads.create": async ({ projectId, boardColumn, review }, { afterReply }) => {
      const thread = await sessions.create(projectId, boardColumn, review);
      if (boardColumn) afterReply(notifyBoardChanged);
      return thread;
    },
    "threads.review": async (params, { connection }) => {
      await chat.reviews.act(params, hostFor(connection));
      return {};
    },
    "threads.placeOnBoard": ({ id, target }, { afterReply }) => {
      const before = sessions.require(id).board?.column;
      sessions.placeOnBoard(id, target);
      if (before !== target?.column) chat.reviews.cancel(id);
      afterReply(notifyBoardChanged);
      return {};
    },
    "threads.createSideChat": ({ threadId, entryId }, { afterReply }) => {
      const thread = sessions.createSideChat(threadId, entryId);
      afterReply(() => notifyThreadChanged(threadId));
      return thread;
    },
    "threads.update": async ({ id, ...patch }, { afterReply }) => {
      if (patch.title) chat.runtimes.rename(id, patch.title);
      const thread = patch.archived
        ? await chat.release([id], () => sessions.update(id, patch))
        : sessions.update(id, patch);
      if (thread.board) afterReply(notifyBoardChanged);
      return thread;
    },
    "threads.delete": async ({ id }, { afterReply }) => {
      const { board } = sessions.require(id);
      await chat.release([id], () => sessions.delete(id));
      if (board) afterReply(notifyBoardChanged);
      return {};
    },
    "threads.history": (params) => chat.history(params),
    "threads.messages": ({ threadId }) => chat.messages(threadId),
    "threads.model": ({ threadId }, { connection }) =>
      chat.runtimes.model(threadId, extensionAudience(connection)) ?? getThreadModel(sessions.require(threadId)),
    "threads.replace": (params, { connection }) => chat.replace(params, hostFor(connection)),
    "threads.fork": ({ threadId, entryId }, { connection }) => chat.fork(threadId, hostFor(connection), entryId),
    "threads.clone": ({ threadId }, { connection }) => chat.fork(threadId, hostFor(connection)),
    "threads.tree": ({ threadId }) => chat.tree(threadId),
    "threads.reload": async ({ threadId }, { connection }) => {
      await chat.reload(threadId, hostFor(connection));
      return {};
    },
    "threads.navigate": async ({ threadId, entryId }, { afterReply, connection }) => {
      const result = await chat.navigate(threadId, entryId, hostFor(connection));
      afterReply(() => notifyThreadChanged(threadId));
      return result;
    },
    "threads.compact": async ({ threadId, instructions }, { connection }) => {
      const compacting = chat.compact(threadId, instructions, hostFor(connection));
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
    "threads.move": async ({ threadId, projectId }, { afterReply }) => {
      const thread = await chat.release([threadId], () => sessions.move(threadId, projectId));
      if (thread.board) afterReply(notifyBoardChanged);
      return thread;
    },
    "threads.reorder": ({ ids }) => {
      sessions.reorder(ids);
      return {};
    },
    "threads.archiveMany": async ({ ids }, { afterReply }) => {
      await chat.release(ids, () => sessions.archiveMany(ids));
      afterReply(notifyBoardChanged);
      return {};
    },
    "files.list": ({ projectId, threadId, path }) => listProjectFiles(directoryFor(projectId, threadId), path),
    "files.root": async ({ projectId, threadId }) => ({
      path: await projectPath(directoryFor(projectId, threadId), ""),
    }),
    "files.search": ({ projectId, threadId, query, includeHidden }) =>
      searchProjectFiles(directoryFor(projectId, threadId), query, includeHidden),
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
    "extensions.activate": async ({ threadId }, { connection }) => {
      await chat.activate(threadId, hostFor(connection));
      return {};
    },
    "extensions.bindings": ({ threadId }, { connection }) =>
      chat.runtimes.bindings(threadId, extensionAudience(connection)),
    "extensions.complete": (params, { connection }) => chat.runtimes.complete(params, extensionAudience(connection)),
    "extensions.shortcut": async ({ threadId, key }, { connection }) => {
      const result = await chat.shortcut(threadId, key, hostFor(connection));
      if (result.handled) notifyThreadChanged(threadId);
      return result;
    },
    "composer.commands": async ({ projectId, threadId }, { connection }) => {
      const scope = resourceContext(projectId, threadId);
      const commands = threadId ? chat.runtimes.commands(threadId, extensionAudience(connection)) : undefined;
      return commands ?? skills.commands(scope);
    },
    "skills.add": async ({ projectId, threadId, ...skill }) => {
      await skills.add(resourceTarget(skill.scope, projectId, threadId), skill);
      chat.invalidateResources(skill.scope === "project" ? (projectId ?? undefined) : undefined);
      return {};
    },
    "skills.setEnabled": async ({ projectId, threadId, name, enabled }) => {
      await skills.setEnabled({ ...resourceContext(projectId, threadId), name, enabled });
      chat.invalidateResources();
      return {};
    },
    "mcp.list": ({ projectId, threadId }) => {
      const { cwd, projectTrusted } = resourceContext(projectId, threadId);
      return listMcp(cwd, projectTrusted, preferences.get().codeModeEnabled);
    },
    "mcp.add": async ({ projectId, threadId, ...server }) => {
      const { cwd } = resourceTarget(server.scope, projectId, threadId);
      await addMcp(cwd, server);
      chat.invalidateResources(server.scope === "project" ? (projectId ?? undefined) : undefined);
      return {};
    },
    "mcp.setEnabled": async ({ projectId, threadId, ...server }) => {
      const { cwd, projectTrusted } = resourceContext(projectId, threadId);
      await setMcpEnabled(cwd, projectTrusted, server);
      chat.invalidateResources(server.scope === "project" ? (projectId ?? undefined) : undefined);
      return {};
    },
    "models.list": ({ threadId }, { connection }) =>
      (threadId ? chat.runtimes.models(threadId, extensionAudience(connection)) : undefined) ?? listModels(),
    "models.default": ({ projectId }) =>
      getDefaultModel(projectId === null ? undefined : sessions.directory(projectId)),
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
      const { result, start } = await chat.prepare(params, hostFor(connection));
      afterReply(start);
      return result;
    },
    "chat.enqueue": async (params, { afterReply, connection }) => {
      const start = await chat.enqueue(params, hostFor(connection));
      if (start) afterReply(start);
      return {};
    },
    "chat.regenerate": async (params, { afterReply, connection }) => {
      const prepared = await chat.regenerate(params, hostFor(connection));
      if (!prepared) return null;
      const { result, start } = prepared;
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
