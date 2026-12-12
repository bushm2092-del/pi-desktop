import { BusinessErrorCode, RpcError, type BrowserAutomation, type FileLocation, type OpenApplication, type OpenApplicationId } from "@pi-desktop/protocol";

export interface HostActions {
  browser?: BrowserAutomation;
  pickFolder(): Promise<string | null>;
  saveFile(filename: string): Promise<string | null>;
  reveal(path: string): Promise<void>;
  listOpenApplications(): Promise<OpenApplication[]>;
  openInApplication(path: string, app: OpenApplicationId, location?: FileLocation): Promise<void>;
  openModelLogin(url: string): Promise<void>;
}

export function requireHost(host?: HostActions) {
  if (!host) throw new RpcError(BusinessErrorCode.Unavailable, "此操作需要本机桌面窗口", { issue: "desktopWindowRequired" });
  return host;
}
