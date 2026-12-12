import { ipcMain, webContents, type IpcMainEvent, type IpcMainInvokeEvent, type WebContents } from "electron";
import type { BrowserPanelReply } from "@pi-desktop/platform/desktop";
import { BrowserAutomationHost } from "./automation.js";

const bindings = new Map<
  number,
  { host: BrowserAutomationHost; origin: string; guests: WeakSet<WebContents> }
>();

function binding(event: IpcMainEvent | IpcMainInvokeEvent) {
  const owner = bindings.get(event.sender.id);
  const frame = event.senderFrame;
  if (owner && frame && frame === event.sender.mainFrame && URL.parse(frame.url)?.origin === owner.origin)
    return owner;
}

function isId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 128;
}

export function bindBrowserIpc(
  renderer: WebContents,
  url: string,
  acceptsUrl: (value: string) => boolean,
  guests: WeakSet<WebContents>,
) {
  const host = new BrowserAutomationHost(renderer, acceptsUrl);
  bindings.set(renderer.id, { host, origin: new URL(url).origin, guests });
  const id = renderer.id;
  renderer.once("destroyed", () => bindings.delete(id));
  return host;
}

ipcMain.on("pi:browser:guest", (event, threadId: unknown, tabId: unknown, guestId: unknown) => {
  const owner = binding(event);
  if (
    !owner ||
    !isId(threadId) ||
    !isId(tabId) ||
    typeof guestId !== "number" ||
    !Number.isSafeInteger(guestId)
  )
    return;
  const guest = webContents.fromId(guestId);
  if (guest && owner.guests.has(guest) && guest.hostWebContents === event.sender) {
    owner.host.bindGuest(threadId, tabId, guest);
  }
});

ipcMain.on("pi:browser:view", (event, threadId: unknown, tabId: unknown) => {
  if ((threadId === null || isId(threadId)) && (tabId === null || isId(tabId))) {
    binding(event)?.host.panel.setView(threadId, tabId);
  }
});

ipcMain.on("pi:browser:reply", (event, id: unknown, reply: BrowserPanelReply | undefined) => {
  if (
    isId(id) &&
    typeof reply?.visible === "boolean" &&
    (reply.error === undefined || typeof reply.error === "string")
  ) {
    binding(event)?.host.panel.reply(id, reply);
  }
});

ipcMain.handle("pi:browser:control", (event, threadId: unknown, action: unknown, id: unknown) => {
  const owner = binding(event);
  if (
    !owner ||
    !isId(threadId) ||
    !isId(id) ||
    (action !== "grant" && action !== "take" && action !== "resume")
  ) {
    throw new Error("Invalid browser control request");
  }
  owner.host.control(threadId, action, id);
});

ipcMain.handle("pi:browser:create-space", (event, threadId: unknown, name: unknown) => {
  const owner = binding(event);
  if (!owner || !isId(threadId) || typeof name !== "string" || !name.trim() || name.length > 80)
    throw new Error("Invalid browser space");
  return owner.host.createUserSpace(threadId, name.trim());
});

ipcMain.handle("pi:browser:preview", (event, threadId: unknown, tabId: unknown) => {
  const owner = binding(event);
  if (!owner || !isId(threadId) || !isId(tabId)) throw new Error("Invalid page preview");
  return owner.host.preview(threadId, tabId);
});

ipcMain.handle("pi:browser:add-page", (event, threadId: unknown, browserId: unknown) => {
  const owner = binding(event);
  if (!owner || !isId(threadId) || !isId(browserId)) throw new Error("Invalid browser space");
  return owner.host.addUserPage(threadId, browserId);
});
