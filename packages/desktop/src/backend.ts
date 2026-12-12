import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { app, utilityProcess } from "electron";
import type { BackendMessage, DesktopResponse } from "@pi-desktop/protocol";
import type { BrowserAutomationHost } from "./browser/automation.js";
import { handleHostRequest } from "./host-actions.js";

export function workspaceWebRoot() {
  return app.isPackaged
    ? join(process.resourcesPath, "web")
    : fileURLToPath(new URL("../../web/dist", import.meta.url));
}

interface BackendOptions {
  dev?: { origin: string; token: string };
  nativeFolderToken: string;
  browser?: BrowserAutomationHost;
  port: string;
}

export function startBackend(dev?: BackendOptions["dev"]) {
  const options: BackendOptions = { dev, nativeFolderToken: randomBytes(32).toString("base64url"), port: "0" };
  let current = launchBackend(options);
  let stopping = false;
  let pending = false;
  let reloading = false;
  const ready = current.ready.then((url) => {
    // The renderer and Vite keep the initial RPC address across utility-process restarts.
    options.port = new URL(url).port;
    return url;
  });

  return {
    ready,
    exited: current.exited,
    nativeFolderToken: options.nativeFolderToken,
    setBrowser(host: BrowserAutomationHost) {
      options.browser = host;
    },
    async reload() {
      if (!dev || stopping) return;
      pending = true;
      if (reloading) return;
      reloading = true;
      try {
        await ready;
        while (pending && !stopping) {
          await current.stop();
          if (stopping) break;
          pending = false;
          try {
            current = launchBackend(options);
            await current.ready;
            console.log("[server] 后端已重新加载");
          } catch (error) {
            console.error("[server] 启动失败，修改后将重试", error);
          }
        }
      } finally {
        reloading = false;
      }
    },
    stop() {
      stopping = true;
      return current.stop();
    },
  };
}

function launchBackend(options: BackendOptions) {
  const { dev, nativeFolderToken } = options;
  const modulePath = app.isPackaged
    ? join(process.resourcesPath, "server", "dist", "main.js")
    : fileURLToPath(new URL("../../server/dist/main.js", import.meta.url));
  const child = utilityProcess.fork(modulePath, [], {
    serviceName: "Pi Desktop Backend",
    env: {
      ...process.env,
      PI_DESKTOP_DEFAULT_RELAY_URL:
        process.env.PI_DESKTOP_DEFAULT_RELAY_URL ?? "wss://learn-codex.tech/pi-relay",
      PI_DESKTOP_DEFAULT_MOBILE_WEB_URL:
        process.env.PI_DESKTOP_DEFAULT_MOBILE_WEB_URL ?? "https://learn-codex.tech/pi/",
      PI_DESKTOP_WEB_ROOT: workspaceWebRoot(),
      PI_DESKTOP_DEV_ORIGIN: dev?.origin ?? "",
      PI_DESKTOP_DEV_TOKEN: dev?.token ?? "",
      PI_DESKTOP_PORT: options.port,
      PI_DESKTOP_NATIVE_FOLDER_TOKEN: nativeFolderToken,
    },
  });

  let stopped = false;
  const browserRequests = new Map<number, AbortController>();
  child.once("exit", () => {
    stopped = true;
    for (const request of browserRequests.values()) request.abort();
  });
  const respond = (message: DesktopResponse) => {
    if (child.pid) child.postMessage(message);
  };

  const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
  const ready = new Promise<string>((resolve, reject) => {
    const deadline = setTimeout(() => {
      child.kill();
      reject(new Error("本机后端启动超时"));
    }, 15_000);
    child.on("message", (message: BackendMessage) => {
      if (message.type === "host.request" && message.method === "browser.run") {
        const { id, threadId, call } = message;
        const controller = new AbortController();
        browserRequests.set(id, controller);
        void Promise.resolve().then(() => {
          const { browser } = options;
          if (!browser) throw new Error("Open the desktop window to use its browser");
          return browser.run(threadId, call, controller.signal);
        }).then(
          (browser) => respond({ type: "host.response", id, path: null, browser }),
          (error: unknown) => respond({ type: "host.response", id, error: error instanceof Error ? error.message : String(error) }),
        ).finally(() => browserRequests.delete(id));
      } else if (message.type === "host.request") {
        void handleHostRequest(child, message);
      } else if (message.type === "host.cancel") {
        browserRequests.get(message.id)?.abort();
      } else if (message.type === "backend.ready") {
        clearTimeout(deadline);
        resolve(message.url);
      } else if (message.type === "backend.failed") {
        clearTimeout(deadline);
        reject(new Error(message.message));
      }
    });
    child.once("exit", () => {
      clearTimeout(deadline);
      reject(new Error("本机后端已退出"));
    });
  });

  return {
    ready,
    exited,
    async stop() {
      if (stopped) return exited;
      stopped = true;
      child.postMessage({ type: "backend.shutdown" });
      const deadline = setTimeout(() => child.kill(), 5_000);
      await exited;
      clearTimeout(deadline);
    },
  };
}
