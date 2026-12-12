import type { BrowserToolCall, BrowserToolResult } from "./browser-automation.js";
import type { FileLocation, OpenApplication, OpenApplicationId } from "./open-application.js";

/** Private messages between the desktop main process and its local backend. */
export type DesktopRequest =
  | { type: "host.request"; id: number; method: "browser.run"; threadId: string; call: BrowserToolCall }
  | { type: "host.request"; id: number; method: "folders.pick" }
  | { type: "host.request"; id: number; method: "files.save"; filename: string }
  | { type: "host.request"; id: number; method: "projects.reveal"; path: string }
  | { type: "host.request"; id: number; method: "files.openTargets" }
  | { type: "host.request"; id: number; method: "files.openIn"; path: string; app: OpenApplicationId; location?: FileLocation }
  | { type: "host.request"; id: number; method: "models.auth.open"; url: string };

export type DesktopResponse =
  | { type: "host.response"; id: number; path: string | null; applications?: OpenApplication[]; browser?: BrowserToolResult }
  | { type: "host.response"; id: number; error: string };

export type BackendMessage =
  DesktopRequest | { type: "host.cancel"; id: number } | { type: "backend.ready"; url: string } | { type: "backend.failed"; message: string };
