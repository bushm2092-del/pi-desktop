import { webContents, type WebContents } from "electron";
import type { ConnectOverCDPTransport } from "playwright";

type Command = { id: number; method: string; params?: Record<string, unknown>; sessionId?: string };

const guestSession = "pi-browser-guest";
const keyboardCommands = new Set(["Input.dispatchKeyEvent", "Input.insertText", "Input.imeSetComposition"]);
export type FocusGuest = (signal: AbortSignal) => Promise<void>;
export type MouseReport = (x: number, y: number, pressed: boolean) => void;

/** Projects a single Electron guest as the browser's only Playwright target. */
export class GuestTransport implements ConnectOverCDPTransport {
  onmessage?: (message: object) => void;
  onclose?: (reason?: string) => void;
  private readonly pageEvents: { method: string; params: Record<string, unknown> }[] = [];
  takeEvents() {
    return this.pageEvents.splice(0);
  }

  pageCommand(method: string, params?: Record<string, unknown>) {
    return this.command({ id: 0, method, params, sessionId: guestSession });
  }

  private readonly childSessions = new Set<string>();
  private attached = false;
  private closed = false;
  private announced = false;

  private readonly debuggerSession: Electron.Debugger;
  private toolSignal?: AbortSignal;

  constructor(
    private readonly guest: WebContents,
    private readonly focusGuest: FocusGuest,
    private readonly reportMouse: MouseReport,
  ) {
    this.debuggerSession = guest.debugger;
  }

  async runTool<T>(signal: AbortSignal, execute: () => Promise<T>): Promise<T> {
    signal.throwIfAborted();
    this.toolSignal = signal;
    try {
      return await execute();
    } finally {
      this.toolSignal = undefined;
    }
  }

  attach() {
    this.debuggerSession.attach("1.3");
    this.attached = true;
    this.debuggerSession.on("message", this.onEvent);
    this.debuggerSession.once("detach", this.onDetach);
  }

  send(message: object) {
    const command = message as Command;
    const { id, sessionId } = command;
    void this.command(command).then(
      (result) => this.emit({ id, sessionId, result }),
      (error: unknown) => this.emit({ id, sessionId, error: { code: -32000, message: String(error) } }),
    );
  }

  close() {
    this.dispose();
  }

  private emit(message: object) {
    if (!this.closed) this.onmessage?.(message);
  }

  private readonly onEvent = (
    _event: Electron.Event,
    method: string,
    params: Record<string, unknown>,
    sessionId?: string,
  ) => {
    if (!sessionId && /^(Page|Network|Runtime)\./.test(method)) {
      if (this.pageEvents.length === 256) this.pageEvents.shift();
      this.pageEvents.push({ method, params });
    }
    const child = params.sessionId;
    if (typeof child === "string") {
      if (method === "Target.attachedToTarget") this.childSessions.add(child);
      if (method === "Target.detachedFromTarget") this.childSessions.delete(child);
    }
    if (this.announced) this.emit({ method, params, sessionId: sessionId || guestSession });
  };

  private readonly onDetach = (_event: Electron.Event, reason: string) => {
    this.attached = false;
    this.dispose(reason);
  };

  private dispose(reason?: string) {
    if (this.closed) return;
    this.closed = true;
    this.debuggerSession.off("message", this.onEvent);
    this.debuggerSession.off("detach", this.onDetach);
    if (this.attached && !this.guest.isDestroyed() && this.debuggerSession.isAttached())
      this.debuggerSession.detach();
    this.onclose?.(reason);
  }

  private targetInfo() {
    return {
      targetId: this.guest.getOrCreateDevToolsTargetId(),
      type: "page",
      browserContextId: "pi-guest-context",
      title: this.guest.getTitle(),
      url: this.guest.getURL(),
      attached: true,
      canAccessOpener: false,
    };
  }

  private trackMouse(params?: Record<string, unknown>) {
    const { type, x, y, buttons } = params ?? {};
    if (typeof x !== "number" || typeof y !== "number") return;
    this.reportMouse(x, y, type === "mousePressed" || (type === "mouseMoved" && Number(buttons) > 0));
  }

  private ownsKeyboardFocus() {
    // Chromium routes keyboard commands through the embedder's focused frame.
    const frame = this.guest.hostWebContents?.focusedFrame;
    return frame !== null && frame !== undefined && webContents.fromFrame(frame) === this.guest;
  }

  private async command({ method, params, sessionId }: Command): Promise<unknown> {
    if (this.closed) throw new Error("Browser guest disconnected");
    if (!sessionId) {
      switch (method) {
        case "Browser.getVersion":
          return {
            protocolVersion: "1.3",
            product: `Chrome/${process.versions.chrome}`,
            userAgent: this.guest.getUserAgent(),
          };
        case "Target.getTargetInfo":
          if (!params?.targetId) return { targetInfo: this.targetInfo() };
          throw new Error("CDP target is outside the authorized guest");
        case "Target.setAutoAttach":
          if (params?.autoAttach && !this.announced) {
            this.announced = true;
            this.emit({
              method: "Target.attachedToTarget",
              params: {
                sessionId: guestSession,
                targetInfo: this.targetInfo(),
                waitingForDebugger: false,
              },
            });
          }
          return {};
        default:
          throw new Error(`Browser-level CDP command unavailable: ${method}`);
      }
    }
    if (sessionId !== guestSession && !this.childSessions.has(sessionId))
      throw new Error("Unknown guest session");
    // The renderer has already made the correct right-panel tab visible.
    if (method === "Page.bringToFront") return {};
    if (method === "Target.getTargetInfo" && sessionId === guestSession && !params?.targetId) {
      return { targetInfo: this.targetInfo() };
    }
    if (
      /^(Browser|Storage)\./.test(method) ||
      (method.startsWith("Target.") && !["Target.setAutoAttach", "Target.getTargetInfo"].includes(method)) ||
      (method === "Target.getTargetInfo" && params?.targetId)
    ) {
      throw new Error(`CDP command unavailable on a guest: ${method}`);
    }
    if (keyboardCommands.has(method)) {
      const signal = this.toolSignal;
      if (!signal) throw new Error("Keyboard input requires an active browser operation");
      if (!this.ownsKeyboardFocus()) await this.focusGuest(signal);
      signal.throwIfAborted();
      if (this.closed || this.guest.isDestroyed()) throw new Error("Browser guest disconnected");
      if (!this.ownsKeyboardFocus()) {
        throw new Error("Keyboard input was blocked because the browser tab could not receive focus");
      }
    }
    if (method === "Input.dispatchMouseEvent" && sessionId === guestSession) this.trackMouse(params);
    return this.debuggerSession.sendCommand(
      method,
      params,
      sessionId === guestSession ? undefined : sessionId,
    );
  }
}
