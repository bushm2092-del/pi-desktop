import type { BrowserAgentCursor, BrowserOperation } from "@pi-desktop/platform/desktop";
import type { WebContents } from "electron";
import type { PanelBridge } from "./panel-bridge.js";

export type BrowserDialog = { type: string; message: string };

/** What an action visibly caused on the page, returned to the Agent next to the tool result. */
export type BrowserReceipt = {
  url: string;
  title: string;
  loading?: true;
  navigated?: true;
  /** `window.open` calls the embedded browser refused; open the address in a new tab to follow them. */
  popups?: { url: string }[];
  downloads?: { url: string; filename: string }[];
  /** A JavaScript dialog that is still open; answer it with browser_handle_dialog. */
  dialog?: BrowserDialog;
};

/** Observes one page operation: drives the Agent cursor in the panel and collects the receipt. */
export class ActionWatch {
  readonly popups: { url: string }[] = [];
  readonly downloads: { url: string; filename: string }[] = [];
  navigated = false;

  constructor(
    private readonly guest: WebContents,
    private readonly tabId: string,
    private readonly browserId: string,
    private readonly operation: BrowserOperation,
    private readonly panel: PanelBridge,
    private readonly dialog: () => BrowserDialog | undefined,
    private readonly release: () => void,
  ) {
    this.show({ browserId, operation, pressed: false });
  }

  private show(cursor: BrowserAgentCursor) {
    this.panel.notify({ type: "cursor", tabId: this.tabId, cursor });
  }

  point(x: number, y: number, pressed: boolean) {
    this.show({ browserId: this.browserId, operation: this.operation, point: { x, y }, pressed });
  }

  receipt(): BrowserReceipt {
    const url = this.guest.getURL();
    const dialog = this.dialog();
    return {
      url,
      title: this.guest.getTitle(),
      ...(this.guest.isLoading() && { loading: true as const }),
      ...(this.navigated && { navigated: true as const }),
      ...(this.popups.length && { popups: this.popups }),
      ...(this.downloads.length && { downloads: this.downloads }),
      ...(dialog && { dialog }),
    };
  }

  stop() {
    this.release();
    this.panel.notify({ type: "cursor", tabId: this.tabId });
  }
}
