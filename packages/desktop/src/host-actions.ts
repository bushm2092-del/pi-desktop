import { BrowserWindow, dialog, shell, type UtilityProcess } from "electron";
import type { DesktopRequest, DesktopResponse } from "@pi-desktop/protocol";
import { listOpenApplications, openInApplication } from "./applications/open.js";

export async function handleHostRequest(child: UtilityProcess, request: Exclude<DesktopRequest, { method: "browser.run" }>) {
  let response: DesktopResponse;
  try {
    let path: string | null = null;
    let applications: Awaited<ReturnType<typeof listOpenApplications>> | undefined;
    if (request.method === "folders.pick") {
      const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const options = { properties: ["openDirectory" as const] };
      const result = window
        ? await dialog.showOpenDialog(window, options)
        : await dialog.showOpenDialog(options);
      path = result.canceled ? null : (result.filePaths[0] ?? null);
    } else if (request.method === "files.save") {
      const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const options = { defaultPath: request.filename };
      const result = window ? await dialog.showSaveDialog(window, options) : await dialog.showSaveDialog(options);
      path = result.canceled ? null : (result.filePath ?? null);
    } else if (request.method === "models.auth.open") {
      const url = URL.parse(request.url);
      if (url?.protocol !== "https:" || url.username || url.password) throw new Error("Invalid login URL");
      await shell.openExternal(url.href);
    } else if (request.method === "files.openTargets") {
      applications = await listOpenApplications();
    } else if (request.method === "files.openIn") {
      await openInApplication(request.path, request.app, request.location);
    } else {
      shell.showItemInFolder(request.path);
    }
    response = { type: "host.response", id: request.id, path, applications };
  } catch {
    response = { type: "host.response", id: request.id, error: "无法完成本机文件操作" };
  }
  if (child.pid) child.postMessage(response);
}
