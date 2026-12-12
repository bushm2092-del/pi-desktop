import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { watchBackend } from "./watch-backend.mjs";

const webRoot = new URL("../packages/web/", import.meta.url);
const require = createRequire(new URL("package.json", webRoot));
const vite = join(dirname(require.resolve("vite/package.json")), "bin", "vite.js");
const host = "127.0.0.1";
const port = Number(process.env.PI_DESKTOP_WEB_PORT ?? "0");
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error("PI_DESKTOP_WEB_PORT must be an integer between 0 and 65535");
}
const token = randomBytes(32).toString("base64url");

const frontend = spawn(process.execPath, [vite, "--host", host, "--port", String(port), "--strictPort"], {
  cwd: fileURLToPath(webRoot),
  env: { ...process.env, PI_DESKTOP_DEV_TOKEN: token, PI_DESKTOP_DEV_SOCKET: "" },
  stdio: ["inherit", "inherit", "inherit", "ipc"],
});
const childExit = (child) => once(child, "exit").then(([code]) => ({ code: code ?? 0 }));
const frontendExit = childExit(frontend);
let desktop;
let server;
let watcher;
let desktopReady = false;
let reloadPending = false;

function reloadBackend() {
  if (!desktopReady) {
    reloadPending = true;
    return;
  }
  if (desktop.connected) desktop.send("backend.reload", (error) => error && stop());
}

function stop() {
  if (desktop?.connected) desktop.disconnect();
  if (frontend.exitCode === null && frontend.signalCode === null) frontend.kill();
}

function launchDesktop(origin) {
  const desktopRoot = new URL("../packages/desktop/", import.meta.url);
  const requireDesktop = createRequire(new URL("package.json", desktopRoot));
  return spawn(requireDesktop("electron"), ["."], {
    cwd: fileURLToPath(desktopRoot),
    env: { ...process.env, PI_DESKTOP_DEV_ORIGIN: origin, PI_DESKTOP_DEV_TOKEN: token },
    stdio: ["inherit", "inherit", "inherit", "ipc"],
  });
}

function connectFrontend(socket) {
  if (frontend.connected) frontend.send(socket, (error) => error && stop());
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);
try {
  const frontendPort = once(frontend, "message").then(([port]) => port);
  if (process.argv.includes("--desktop")) {
    watcher = watchBackend(reloadBackend);
  }
  const frontendReady = await Promise.race([
    Promise.all([frontendPort, watcher?.ready]).then(([port]) => ({ port })),
    frontendExit,
  ]);
  if ("code" in frontendReady) {
    process.exitCode = frontendReady.code;
  } else {
    const origin = `http://${host}:${frontendReady.port}`;
    if (watcher) {
      desktop = launchDesktop(origin);
      const desktopExit = childExit(desktop);
      const exit = Promise.race([frontendExit, desktopExit]);
      const ready = await Promise.race([
        once(desktop, "message").then(([socket]) => ({ socket })),
        exit,
      ]);
      if ("socket" in ready) {
        connectFrontend(ready.socket);
        desktopReady = true;
        if (reloadPending) reloadBackend();
      }
      process.exitCode = "code" in ready ? ready.code : (await exit).code;
    } else {
      const { loadServerConfig } = await import("../packages/server/dist/config.js");
      const { startServer } = await import("../packages/server/dist/server.js");
      server = await startServer({ ...(await loadServerConfig()), port: 0, dev: { origin, token } });
      const socket = new URL("/rpc", server.url);
      socket.protocol = "ws:";
      connectFrontend(socket.href);
      process.exitCode = (await frontendExit).code;
    }
  }
} finally {
  process.off("SIGINT", stop);
  process.off("SIGTERM", stop);
  stop();
  watcher?.close();
  await server?.close();
}
