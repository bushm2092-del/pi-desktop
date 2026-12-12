export { BrowserFrame } from "./browser-frame";
export { parseWebAddress } from "./runtime";
export type { DesktopBrowser } from "@pi-desktop/platform/renderer";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
export const desktopBrowser = rendererPlatform.desktopBrowser;
export { useWebView } from "./web-view";
