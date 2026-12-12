import type {
  BrowserAutomationBridge,
  DesktopAppearance,
  DesktopBrowser,
  DesktopPower,
  PlatformTheme,
} from "@pi-desktop/platform/desktop";
import electron = require("electron");

const { contextBridge, ipcRenderer } = electron;

const argumentValue = (prefix: string) =>
  process.argv.find((argument) => argument.startsWith(prefix))?.slice(prefix.length);

if (process.isMainFrame) {
  contextBridge.exposeInMainWorld("piDesktopAppearance", {
    platform: process.platform,
    backdrop: argumentValue("--pi-window-backdrop=") as DesktopAppearance["backdrop"],
    nativeFolderToken: argumentValue("--pi-native-folder-token="),
    devRpcUrl: argumentValue("--pi-dev-rpc-url="),
    setTheme: (theme: PlatformTheme) => ipcRenderer.send("pi:appearance:set-theme", theme),
  } satisfies DesktopAppearance);
  const partition = argumentValue("--pi-browser-partition=");
  if (partition) {
    const automation: BrowserAutomationBridge = {
      bindGuest: (threadId, tabId, guestId) => ipcRenderer.send("pi:browser:guest", threadId, tabId, guestId),
      setView: (threadId, tabId) => ipcRenderer.send("pi:browser:view", threadId, tabId),
      onCommand(handler) {
        const listener = (_event: Electron.IpcRendererEvent, ...args: Parameters<typeof handler>) => handler(...args);
        ipcRenderer.on("pi:browser:command", listener);
        return () => ipcRenderer.off("pi:browser:command", listener);
      },
      reply: (id, reply) => ipcRenderer.send("pi:browser:reply", id, reply),
      onEvent(handler) {
        const listener = (_event: Electron.IpcRendererEvent, value: Parameters<typeof handler>[0]) => handler(value);
        ipcRenderer.on("pi:browser:event", listener);
        return () => ipcRenderer.off("pi:browser:event", listener);
      },
      preview: (threadId, tabId) => ipcRenderer.invoke("pi:browser:preview", threadId, tabId),
      addPage: (threadId, browserId) => ipcRenderer.invoke("pi:browser:add-page", threadId, browserId),
      createSpace: (threadId, name) => ipcRenderer.invoke("pi:browser:create-space", threadId, name),
      control: (threadId, action, id) => ipcRenderer.invoke("pi:browser:control", threadId, action, id),
    };
    contextBridge.exposeInMainWorld("piDesktopBrowser", { partition, automation } satisfies DesktopBrowser);
  }
  contextBridge.exposeInMainWorld("piDesktopPower", {
    getMode: () => ipcRenderer.invoke("pi:power:get-mode"),
    setMode: (mode) => ipcRenderer.invoke("pi:power:set-mode", mode),
  } satisfies DesktopPower);
}
