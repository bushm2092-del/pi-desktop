export type BrowserPanelCommand =
  | { type: "open"; threadId: string; tabId: string; url: string; spaceId: string; userInitiated: boolean }
  | { type: "show" | "close"; threadId: string; tabId: string }
  | { type: "focus"; threadId: string; tabId: string; guestId: number }
  | { type: "showPanel"; threadId: string };

export type BrowserPanelReply = { visible: boolean; error?: string };

export type BrowserOperation =
  | "open" | "close" | "navigate" | "back" | "snapshot" | "find" | "click" | "hover" | "drag" | "type"
  | "fill" | "select" | "press" | "dialog" | "console" | "evaluate" | "upload" | "drop" | "resize"
  | "download" | "network" | "mouse" | "wait" | "screenshot";

export type BrowserControlState = {
  threadId: string;
  browserId: string;
  tabId?: string;
  title?: string;
  name?: string;
  completed?: boolean;
  operation?: BrowserOperation;
  ownership: "agent" | "agentDelegatedToUser" | "user";
  reason?: string;
};

/** Agent 在页面里的光标：坐标是页面视口像素，缺省表示这次操作没有鼠标动作；整个 cursor 缺省表示操作结束。 */
export type BrowserAgentCursor = {
  browserId: string;
  operation: BrowserOperation;
  point?: { x: number; y: number };
  pressed: boolean;
};

export type BrowserPanelEvent =
  | { type: "state"; state: BrowserControlState }
  | { type: "tab"; tabId: string; browserId?: string }
  | { type: "cursor"; tabId: string; cursor?: BrowserAgentCursor };

export interface BrowserAutomationBridge {
  preview(threadId: string, tabId: string): Promise<string | null>;
  addPage(threadId: string, browserId: string): Promise<void>;
  createSpace(threadId: string, name: string): Promise<void>;
  bindGuest(threadId: string, tabId: string, guestId: number): void;
  setView(threadId: string | null, tabId: string | null): void;
  onCommand(handler: (id: string, command: BrowserPanelCommand) => void): () => void;
  reply(id: string, reply: BrowserPanelReply): void;
  onEvent(handler: (event: BrowserPanelEvent) => void): () => void;
  control(threadId: string, action: "grant" | "take" | "resume", id: string): Promise<void>;
}
