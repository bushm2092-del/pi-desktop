import { EventEmitter, once } from "node:events";
import { randomUUID } from "node:crypto";
import { browserSnapshotRefs } from "@pi-desktop/protocol";
import type { WebContents } from "electron";
import type { BrowserOperation } from "@pi-desktop/platform/desktop";
import { PageDownloads } from "./downloads.js";
import { ActionWatch, type BrowserDialog } from "./action-watch.js";
import type { PanelBridge } from "./panel-bridge.js";
import { connectPlaywrightTools, type PlaywrightTools } from "./playwright-tools.js";

export class BrowserTab {
  private session?: PlaywrightTools;
  private snapshot?: { id: string; refs: Set<string> };
  private readonly aliases = new Map<string, string>();
  private readonly references = new Map<string, string>();
  private nextRef = 1;

  alias(ref: string) {
    let alias = this.aliases.get(ref);
    if (!alias) {
      alias = "@" + this.nextRef++;
      this.aliases.set(ref, alias);
      this.references.set(alias, ref);
    }
    return alias;
  }

  resolveRef(value: string) {
    if (!/^@\d+$/.test(value)) return value;
    const ref = this.references.get(value);
    if (!ref || !this.snapshot?.refs.has(ref)) throw new Error("Read a fresh snapshot of this tab");
    return ref;
  }

  clearSnapshot() {
    this.snapshot = undefined;
    this.aliases.clear();
    this.references.clear();
  }

  private watching?: ActionWatch;
  readonly downloads = new PageDownloads();
  private readonly chooserEvents = new EventEmitter();
  private chooserGeneration = new AbortController();

  async waitPageEvent(kind: "popup" | "download", timeout: number, signal: AbortSignal) {
    const lifetime = AbortSignal.any([signal, this.closed.signal, this.chooserGeneration.signal, AbortSignal.timeout(timeout)]);
    if (!this.guest) throw new Error("Browser tab closed");
    if (kind === "download") return this.downloads.wait(this.guest, lifetime);
    const [url] = await once(this.chooserEvents, "popup", {signal: lifetime});
    return String(url);
  }

  async waitForFileChooser(timeout: number, signal: AbortSignal) {
    const lifetime = AbortSignal.any([signal, this.closed.signal, this.chooserGeneration.signal, AbortSignal.timeout(timeout)]);
    const [item] = await once(this.chooserEvents, "chooser", { signal: lifetime });
    return item as { multiple: boolean };
  }

  private dialog?: BrowserDialog;
  get pendingDialog() {
    return this.dialog;
  }

  readonly closed = new AbortController();
  guest?: WebContents;
  private thumbnail: string | null = null;
  private capture?: Promise<string | null>;

  preview() {
    if (this.capture) return this.capture;
    const guest = this.guest;
    if (!guest || guest.isDestroyed()) return Promise.resolve(this.thumbnail);
    this.capture = guest.capturePage().then(image => {
      if (!image.isEmpty()) this.thumbnail = image.resize({ width: 640 }).toDataURL();
      return this.thumbnail;
    }).catch(() => this.thumbnail).finally(() => { this.capture = undefined; });
    return this.capture;
  }

  constructor(
    readonly id: string,
    readonly threadId: string,
    private readonly panel: PanelBridge,
    public browserId?: string,
    readonly openedBy: "agent" | "unknown" = browserId ? "agent" : "unknown",
  ) {}

  attach(guest: WebContents) {
    if (this.guest === guest) return;
    this.invalidate();
    this.guest = guest;
    guest.on("did-start-navigation", (event) => {
      if (event.isMainFrame) this.clearSnapshot();
    });
    const navigated = (event: { isMainFrame: boolean }) => {
      if (event.isMainFrame && this.watching) this.watching.navigated = true;
    };
    guest.on("did-navigate", () => navigated({ isMainFrame: true }));
    guest.on("did-navigate-in-page", (_event, _url, isMainFrame) => navigated({ isMainFrame }));
    guest.on("did-stop-loading", () => { void this.preview(); });
    guest.on("render-process-gone", () => this.invalidate());
    guest.setWindowOpenHandler(({ url }) => {
      this.watching?.popups.push({ url });
      this.chooserEvents.emit("popup", url);
      return { action: "deny" };
    });
    const download = (_event: Electron.Event, item: Electron.DownloadItem, source: WebContents) => {
      if (source === guest) this.watching?.downloads.push({ url: item.getURL(), filename: item.getFilename() });
    };
    const session = guest.session;
    session.on("will-download", download);
    guest.debugger.on("message", (_event, method, params: { type?: string; message?: string; mode?: string }) => {
      if (method === "Page.fileChooserOpened") {
        this.chooserEvents.emit("chooser", { multiple: params.mode === "selectMultiple" });
      }
      if (method === "Page.javascriptDialogOpening") {
        this.dialog = { type: String(params.type), message: String(params.message) };
      } else if (method === "Page.javascriptDialogClosed") {
        this.dialog = undefined;
      }
    });
    guest.once("destroyed", () => {
      session.off("will-download", download);
      if (this.guest !== guest) return;
      this.closed.abort(new Error("Browser tab was closed"));
      this.downloads.close();
      this.invalidate();
    });
  }

  /**
   * Resolves once the page's address has committed, like Playwright's goto: a network failure rejects with its
   * reason, and a slow page that keeps loading after the commit is still usable.
   */
  async waitForLoad(url: string, signal: AbortSignal) {
    const guest = this.guest;
    if (!guest) throw new Error("Browser tab was closed");
    const committed = () => !["", "about:blank"].includes(guest.getURL());
    if (!committed()) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => finish(new Error(`Timed out loading ${url}`)), 20_000);
        const failed = (_event: Electron.Event, code: number, description: string, address: string, main: boolean) => {
          // -3 is a navigation superseded by another one.
          if (main && code !== -3) finish(new Error(`Could not load ${address}: ${description}`));
        };
        const finish = (error?: Error) => {
          clearTimeout(timer);
          guest.off("did-navigate", done);
          guest.off("did-fail-load", failed);
          signal.removeEventListener("abort", aborted);
          if (error) reject(error);
          else resolve();
        };
        const done = () => finish();
        const aborted = () => finish(signal.reason as Error);
        guest.on("did-navigate", done);
        guest.on("did-fail-load", failed);
        signal.addEventListener("abort", aborted, { once: true });
        if (signal.aborted) aborted();
      });
    }
    if (guest.isLoadingMainFrame()) {
      // Best effort: let the page finish loading briefly, but do not wait for slow ads or trackers.
      await new Promise<void>((resolve) => {
        const finish = () => {
          clearTimeout(timer);
          guest.off("did-stop-loading", finish);
          resolve();
        };
        const timer = setTimeout(finish, 5_000);
        guest.on("did-stop-loading", finish);
      });
    }
  }

  /** Starts observing a page operation; call `stop()` on the result when it ends. */
  watch(operation: BrowserOperation) {
    const guest = this.guest;
    if (!guest || !this.browserId) throw new Error("Browser tab was closed");
    const watch = new ActionWatch(
      guest,
      this.id,
      this.browserId,
      operation,
      this.panel,
      () => this.dialog,
      () => {
        if (this.watching === watch) this.watching = undefined;
      },
    );
    this.watching = watch;
    return watch;
  }

  /**
   * Records the element references of a snapshot. A full snapshot replaces the tab's references; a partial one
   * (a subtree or search result) adds to them and keeps the current id, like references that outlive input actions.
   */
  createSnapshot(text: string, partial = false) {
    const refs = browserSnapshotRefs(text);
    if (partial && this.snapshot) {
      for (const ref of refs) this.snapshot.refs.add(ref);
      return this.snapshot.id;
    }
    const id = randomUUID();
    this.snapshot = { id, refs: new Set(refs) };
    return id;
  }

  /** References stay valid until the tab navigates; an explicit snapshotId must still be the current one. */
  checkSnapshot(id: string | undefined, targets: string[]) {
    const snapshot = this.snapshot;
    if (!snapshot || (id !== undefined && snapshot.id !== id) || targets.some((target) => !snapshot.refs.has(target))) {
      throw new Error("Read a fresh snapshot of this tab and use its element references");
    }
  }

  invalidate() {
    this.chooserGeneration.abort(new Error("Page session ended"));
    this.chooserGeneration = new AbortController();
    this.clearSnapshot();
    const session = this.session;
    this.session = undefined;
    void session?.close().catch(console.error);
  }

  async tools(signal: AbortSignal) {
    const guest = this.guest;
    if (!guest || guest.isDestroyed()) throw new Error("Browser tab was closed");
    if (!this.session) {
      this.session = await connectPlaywrightTools(guest, signal, (keyboardSignal) =>
        this.panel.focusGuest(this.threadId, this.id, guest, keyboardSignal),
        (x, y, pressed) => this.watching?.point(x, y, pressed),
      );
    }
    return this.session;
  }
}
