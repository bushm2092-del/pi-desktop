import { ApplicationError, type BackendMessage, type DesktopRequest, type DesktopResponse } from "@pi-desktop/protocol";
import type { HostActions } from "./host-actions.js";

interface ParentPort {
  on(event: "message", listener: (event: { data: unknown }) => void): void;
  postMessage(message: BackendMessage): void;
}

export function connectParent() {
  const port = (process as NodeJS.Process & { parentPort?: ParentPort }).parentPort;
  if (!port) return;

  let nextId = 1;
  let onShutdown: (() => void) | undefined;
  const pending = new Map<number, (response: DesktopResponse) => void>();
  port.on("message", ({ data }) => {
    const message = data as DesktopResponse | { type: "backend.shutdown" };
    if (message.type === "backend.shutdown") {
      onShutdown?.();
      return;
    }
    if (message.type === "host.response") {
      pending.get(message.id)?.(message);
    }
  });

  type HostAction = { [M in DesktopRequest["method"]]:
    Omit<Extract<DesktopRequest, { method: M }>, "type" | "id">
  }[DesktopRequest["method"]];
  function request(action: HostAction, signal?: AbortSignal) {
    signal?.throwIfAborted();
    const id = nextId++;
    const message: DesktopRequest = { type: "host.request", id, ...action };
    return new Promise<Extract<DesktopResponse, { path: string | null }>>((resolve, reject) => {
      const cleanup = () => {
        pending.delete(id);
        clearTimeout(deadline);
        signal?.removeEventListener("abort", abort);
      };
      const cancel = (error: unknown) => {
        cleanup();
        send({ type: "host.cancel", id });
        reject(error);
      };
      const abort = () => cancel(signal?.reason);
      const deadline = action.method === "browser.run" && action.call.name === "browser_handoff"
        ? undefined
        : setTimeout(() => cancel(new ApplicationError("desktopUnresponsive", "桌面窗口未响应")), 5 * 60_000);
      pending.set(id, (response) => {
        cleanup();
        if ("error" in response) {
          reject(action.method === "browser.run"
            ? new Error(response.error)
            : new ApplicationError("nativeFileOperationFailed", response.error));
        } else resolve(response);
      });
      signal?.addEventListener("abort", abort, { once: true });
      send(message);
    });
  }

  const hostActions: HostActions = {
    browser: async (threadId, call, signal) => {
      const { browser } = await request({ method: "browser.run", threadId, call }, signal);
      if (!browser) throw new Error("The desktop returned no browser result");
      return browser;
    },
    pickFolder: async () => (await request({ method: "folders.pick" })).path,
    openModelLogin: async (url) => {
      await request({ method: "models.auth.open", url });
    },
    saveFile: async (filename) => (await request({ method: "files.save", filename })).path,
    reveal: async (path) => {
      await request({ method: "projects.reveal", path });
    },
    listOpenApplications: async () => {
      const { applications } = await request({ method: "files.openTargets" });
      if (!applications) throw new ApplicationError("nativeFileOperationFailed", "无法查询本机应用");
      return applications;
    },
    openInApplication: async (path, app, location) => {
      await request({ method: "files.openIn", path, app, location });
    },
  };

  const send = (message: BackendMessage) => port.postMessage(message);

  return {
    hostActions,
    setShutdown(listener: () => void) {
      onShutdown = listener;
    },
    send,
  };
}
