import type { BrowserAutomationBridge } from "./browser-automation.cjs";
export type * from "./browser-automation.cjs";

export type PlatformTheme = "system" | "light" | "dark";

export interface DesktopAppearance {
  platform: string;
  backdrop?: "vibrancy" | "acrylic" | "alpha" | "opaque";
  nativeFolderToken?: string;
  devRpcUrl?: string;
  setTheme: (theme: PlatformTheme) => void;
}

export interface DesktopBrowser {
  partition: string;
  automation: BrowserAutomationBridge;
}

export type DesktopPowerMode = "system" | "keep-awake" | "keep-display-on";

export interface DesktopPower {
  getMode(): Promise<DesktopPowerMode>;
  setMode(mode: DesktopPowerMode): Promise<DesktopPowerMode>;
}
