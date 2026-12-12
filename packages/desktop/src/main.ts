import { app, BrowserWindow, dialog } from "electron";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createBackgroundTray } from "./background-tray.js";
import { startBackend, workspaceWebRoot } from "./backend.js";
import { bindBrowserIpc } from "./browser/ipc.js";
import { browserPartition, protectWorkspaceBrowser } from "./embedded-browser.js";
import { bindDesktopPower, startDesktopPower } from "./power.js";
import { bindWindowAppearance, restoreStartupTheme, windowAppearance } from "./window-appearance.js";

const icon = app.isPackaged
  ? join(process.resourcesPath, "icon.png")
  : fileURLToPath(new URL("../build/icon.png", import.meta.url));

function desktopDevelopment() {
  if (app.isPackaged || !process.send) return;
  const { PI_DESKTOP_DEV_ORIGIN: origin, PI_DESKTOP_DEV_TOKEN: token } = process.env;
  if (!origin && !token) return;
  const url = URL.parse(origin ?? "");
  if (url?.protocol !== "http:" || url.hostname !== "127.0.0.1" || url.origin !== origin || !url.port || !token) {
    throw new Error("无效的桌面开发服务器配置");
  }
  return { origin, token };
}

async function openWorkspace(
  backend: ReturnType<typeof startBackend>,
  power: ReturnType<typeof startDesktopPower>,
  showStartup = false,
  development?: { origin: string; socket: string },
) {
  const { backdrop, options } = windowAppearance();
  const window = new BrowserWindow({
    width: 1220,
    height: 820,
    minWidth: 680,
    minHeight: 480,
    title: "Pi Desktop",
    show: false,
    icon,
    ...options,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: true,
      preload: fileURLToPath(new URL("./appearance-preload.cjs", import.meta.url)),
      additionalArguments: [
        `--pi-window-backdrop=${backdrop}`,
        `--pi-browser-partition=${browserPartition}`,
        `--pi-native-folder-token=${backend.nativeFolderToken}`,
        ...(development ? [`--pi-dev-rpc-url=${development.socket}`] : []),
      ],
    },
  });

  if (showStartup && !development) {
    void window.loadFile(join(workspaceWebRoot(), "startup.html")).then(
      () => {
        if (!window.isDestroyed() && window.webContents.getURL().startsWith("file:")) window.show();
      },
      // If the backend is already ready, navigating to the workspace cancels the startup page.
      (error: Error) => {
        if (!error.message.includes("ERR_ABORTED")) console.error(error.message);
      },
    );
  }
  const backendUrl = await backend.ready;
  const url = development?.origin ?? backendUrl;
  if (window.isDestroyed()) return;
  bindWindowAppearance(window, url, backdrop);
  bindDesktopPower(window, url, power);
  const { guests, acceptsUrl } = protectWorkspaceBrowser(window.webContents, url, backendUrl);
  backend.setBrowser(bindBrowserIpc(window.webContents, url, acceptsUrl, guests));
  await window.loadURL(url);
  if (!window.isDestroyed() && !window.isVisible()) window.show();
}

async function startDesktop() {
  restoreStartupTheme();
  if (!app.isPackaged) app.dock?.setIcon(icon);

  const dev = desktopDevelopment();
  if (dev && !process.connected) {
    app.quit();
    return;
  }
  const power = startDesktopPower(join(app.getPath("userData"), "power-mode"));
  const backend = startBackend(dev);
  let tray: ReturnType<typeof createBackgroundTray> | undefined;
  let shuttingDown = false;

  let development: { origin: string; socket: string } | undefined;
  if (dev) {
    process.on("message", (message) => {
      if (message === "backend.reload") void backend.reload().catch(console.error);
    });
    process.once("disconnect", () => app.quit());
    process.once("SIGINT", () => app.quit());
    process.once("SIGTERM", () => app.quit());
  }

  function showWorkspace() {
    if (shuttingDown || (dev && !development)) return;
    tray?.destroy();
    tray = undefined;
    const window = BrowserWindow.getAllWindows()[0];
    if (window) {
      if (window.isMinimized()) window.restore();
      else window.show();
      window.focus();
    } else {
      void openWorkspace(backend, power, false, development).catch(console.error);
    }
  }

  app.on("activate", showWorkspace);
  app.on("second-instance", showWorkspace);
  app.on("window-all-closed", () => {
    if (process.platform === "darwin") return;
    if (power.getMode() === "system") {
      app.quit();
      return;
    }
    try {
      tray ??= createBackgroundTray(icon, showWorkspace);
    } catch (error) {
      console.error(error);
    }
  });
  app.on("before-quit", (event) => {
    if (shuttingDown) return;
    event.preventDefault();
    shuttingDown = true;
    tray?.destroy();
    power.dispose();
    void backend
      .stop()
      .catch(console.error)
      .finally(() => app.quit());
  });
  if (!dev) {
    void backend.exited.then(() => {
      power.dispose();
      if (!shuttingDown && BrowserWindow.getAllWindows().length === 0) app.quit();
    });
  }

  if (dev) {
    const socket = new URL("/rpc", await backend.ready);
    if (shuttingDown) return;
    socket.protocol = "ws:";
    development = { origin: dev.origin, socket: socket.href };
    process.send?.(development.socket, (error) => {
      if (error) app.quit();
    });
  }
  await openWorkspace(backend, power, true, development);
}

if (app.requestSingleInstanceLock()) {
  void app
    .whenReady()
    .then(startDesktop)
    .catch((error: unknown) => {
      dialog.showErrorBox("Pi Desktop", error instanceof Error ? error.message : String(error));
      app.quit();
    });
} else {
  app.quit();
}
