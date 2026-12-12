import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { copyFile, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import type { DownloadItem, WebContents } from "electron";

const handled = new WeakSet<DownloadItem>();
const armed = new WeakMap<WebContents, (item: DownloadItem) => void>();

/** The persistent guest session denies unsolicited downloads. Only the waiting guest can accept one. */
export function handleBrowserDownload(event: Electron.Event, item: DownloadItem, guest: WebContents) {
  if (handled.has(item)) return;
  handled.add(item);
  const receive = armed.get(guest);
  if (!receive) event.preventDefault();
  else receive(item);
}

export class PageDownloads {
  private readonly files = new Map<
    string,
    { path: string; directory: string; item: DownloadItem; done: Promise<string>; active: boolean }
  >();

  wait(guest: WebContents, signal: AbortSignal) {
    signal.throwIfAborted();
    if (armed.has(guest)) throw new Error("Page already has a download wait");
    return new Promise<{ id: string; url: string; filename: string }>((resolve, reject) => {
      const clean = () => {
        armed.delete(guest);
        signal.removeEventListener("abort", abort);
      };
      const abort = () => {
        clean();
        reject(signal.reason);
      };
      signal.addEventListener("abort", abort, { once: true });
      armed.set(guest, (item) => {
        clean();
        try {
          const id = randomUUID();
          const directory = mkdtempSync(join(tmpdir(), "pi-download-"));
          const path = join(directory, "download");
          item.setSavePath(path);
          const done = new Promise<string>((resolve) => item.once("done", (_event, state) => resolve(state)));
          const file = { directory, path, item, done, active: true };
          this.files.set(id, file);
          void done.then(() => {
            file.active = false;
          });
          resolve({ id, url: item.getURL(), filename: item.getFilename() });
        } catch (error) {
          item.cancel();
          reject(error);
        }
      });
    });
  }

  async command(
    id: string,
    action: "path" | "failure" | "cancel" | "delete" | "saveAs",
    destination?: string,
  ) {
    const file = this.files.get(id);
    if (!file) throw new Error("Unknown download for this page");
    if (action === "cancel") {
      if (file.active) file.item.cancel();
      return null;
    }
    const state = await file.done;
    if (action === "failure") return state === "completed" ? null : state;
    if (action === "delete") {
      await rm(file.directory, { recursive: true, force: true });
      this.files.delete(id);
      return null;
    }
    if (state !== "completed") throw new Error("Download " + state);
    if (action === "path") return file.path;
    if (!destination || !isAbsolute(destination))
      throw new Error("Expected an absolute download destination");
    await mkdir(dirname(destination), { recursive: true });
    await copyFile(file.path, destination);
    return null;
  }

  close() {
    for (const [id, file] of this.files) {
      if (file.active) file.item.cancel();
      void this.command(id, "delete").catch(console.error);
    }
  }
}
