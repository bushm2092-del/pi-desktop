import { randomBytes } from "node:crypto";
import type { MethodResult } from "@pi-desktop/protocol";
import type { Server } from "node:http";
import { dirname, resolve } from "node:path";
import { Chat, ModelProviderAuth, Projects, Sessions, Skills, Terminals } from "@pi-desktop/core";
import {
  getOrCreateSetting,
  openDatabase,
  SqlitePreferences,
  SqliteProjects,
  SqliteSessions,
  SqliteSkillPolicy,
} from "@pi-desktop/storage";
import type { HostActions } from "./desktop/host-actions.js";
import { createDispatcher } from "./rpc/dispatcher.js";
import { createHandlers, extensionAudience } from "./rpc/handlers.js";
import { mobilePairingHandlers } from "./rpc/mobile-pairing.js";
import { modelProviderHandlers } from "./rpc/model-providers.js";
import { ProjectFolders } from "./rpc/project-folders.js";
import { createHttpServer } from "./transport/http.js";
import { createSockets } from "./transport/websocket.js";
import { DesktopRelay } from "./relay/desktop-relay.js";
import type { RelayConnectorOptions } from "./transport/relay-connector.js";

interface ServerOptions {
  port: number;
  webRoot?: string;
  databasePath: string;
  conversationWorkspaceRoot?: string;
  projectBrowseRoots?: string[];
  nativeFolderToken?: string;
  dev?: { origin: string; token: string };
  hostActions?: HostActions;
  personalDirectory?: string;
  relay?: RelayConnectorOptions;
  relayDefaults?: Partial<MethodResult<"mobilePairing.setup">>;
}

export async function startServer(options: ServerOptions) {
  let port = options.port;
  const host = "127.0.0.1";
  const database = openDatabase(options.databasePath);
  const token =
    options.dev?.token ??
    getOrCreateSetting(database, "rpc_token", () => randomBytes(32).toString("base64url"));
  const acceptsHost = (header: string | undefined) => header === `${host}:${port}`;
  const acceptsOrigin = (origin: string | undefined) =>
    origin === undefined || origin === `http://${host}:${port}` || origin === options.dev?.origin;

  const preferences = new SqlitePreferences(database);
  let http: Server;
  try {
    http = createHttpServer(options.webRoot, token, acceptsHost, () => preferences.get());
  } catch (error) {
    database.close();
    throw error;
  }
  const projects = new Projects(new SqliteProjects(database));
  const sessions = new Sessions(
    new SqliteSessions(database),
    projects,
    options.conversationWorkspaceRoot ?? resolve(dirname(options.databasePath), "workspaces"),
    options.personalDirectory,
  );
  const skills = new Skills(new SqliteSkillPolicy(database));
  const chat = new Chat(sessions, {
    boardChanged: () => sockets.notify("threads.boardChanged", {}),
    started: (event) => sockets.notify("chat.started", event),
    delta: (event) => sockets.notify("chat.delta", event),
    reasoning: (event) => sockets.notify("chat.reasoning", event),
    tool: (event) => sockets.notify("chat.tool", event),
    lifecycle: (event) => sockets.notify("chat.lifecycle", event),
    contentReplaced: (event) => sockets.notify("chat.contentReplaced", event),
    finished: (event) => sockets.notify("chat.finished", event),
  }, skills, () => preferences.get(), {
    changed: (audience) => sockets.notify("extensions.changed", {}, peer => extensionAudience(peer) === audience),
    notify: (audience, event) => sockets.notify("extensions.notify", event, peer => extensionAudience(peer) === audience),
  });
  const terminals = new Terminals(projects, {
    output: ({ ownerId, ...event }) => sockets.notifyPeer(ownerId, "terminal.output", event),
    exit: ({ ownerId, ...event }) => sockets.notifyPeer(ownerId, "terminal.exit", event),
  });
  const notifyModelsChanged = () => {
    chat.invalidateResources();
    sockets.notify("models.changed", {});
  };
  const modelAuth = new ModelProviderAuth(notifyModelsChanged);
  const relay = new DesktopRelay(database, (emit) => sockets.openRemotePeer(emit), options.relayDefaults);
  const receive = createDispatcher(
    createHandlers(
      projects,
      sessions,
      chat,
      terminals,
      skills,
      preferences,
      token,
      () => sockets.notify("threads.readChanged", {}),
      () => sockets.notify("threads.boardChanged", {}),
      (threadId) => sockets.notify("threads.changed", { threadId }),
      (threadId) => sockets.notify("extensions.registered", { threadId }),
      (peer, from, threadId, draft) => sockets.notifyPeer(peer, "threads.replaced", { from, threadId, draft }),
      notifyModelsChanged,
      (projectId)=>sockets.notify("packages.changed",{projectId}),
      data=>sockets.notify("packages.progress",data),
      modelProviderHandlers(modelAuth, notifyModelsChanged, options.hostActions),
      mobilePairingHandlers(relay),
      new ProjectFolders(options.projectBrowseRoots, options.personalDirectory),
      options.hostActions,
      options.nativeFolderToken,
    ),
  );
  const sockets = createSockets(http, acceptsHost, acceptsOrigin, receive, (connectionId) => {
    terminals.closeOwner(connectionId);
    modelAuth.closeOwner(connectionId);
  });
  let closing: Promise<void> | undefined;

  function close() {
    return (closing ??= (async () => {
      const httpClosed = new Promise<void>((resolve) => http.close(() => resolve()));
      relay.close();
      chat.runtimes.closeDialogs();
      await sockets.close();
      terminals.closeAll();
      await modelAuth.close();
      await chat.close();
      await httpClosed;
      database.close();
    })());
  }

  try {
    await new Promise<void>((resolve, reject) => {
      http.once("error", reject);
      http.listen(port, host, () => {
        http.off("error", reject);
        resolve();
      });
    });
    const address = http.address();
    if (!address || typeof address === "string") throw new Error("无法确定后端监听地址");
    port = address.port;
    relay.start(options.relay);
    return {
      url: `http://${host}:${port}/`,
      issuePairing: (webUrl: string) => relay.issue(webUrl),
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}
