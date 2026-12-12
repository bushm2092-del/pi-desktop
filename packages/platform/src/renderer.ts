import { themeStorageKey } from "./theme.js";
import type { DesktopAppearance, DesktopBrowser, DesktopPower, PlatformTheme } from "./desktop.cjs";
import {
  hasPairingFragment,
  mobileClientParameter,
  mobileClientValue,
  readPairing,
  scanPairingMessage,
} from "./pairing.js";

export type { DesktopBrowser, DesktopPower } from "./desktop.cjs";

interface RendererWindow extends Window {
  ReactNativeWebView?: { postMessage: (message: string) => void };
  piDesktopAppearance?: DesktopAppearance;
  piDesktopBrowser?: DesktopBrowser;
  piDesktopPower?: DesktopPower;
}

const host = typeof window === "undefined" ? undefined : (window as RendererWindow);
const appearance = host?.piDesktopAppearance;
const page = host && new URL(host.location.href);
const kind = appearance
  ? "desktop"
  : page?.searchParams.get(mobileClientParameter) === mobileClientValue
    ? "mobile"
    : "web";

export const rendererPlatform = {
  kind,
  usesAppleKeyboard: appearance
    ? appearance.platform === "darwin"
    : /Mac|iPhone|iPad/.test(host?.navigator.platform ?? ""),
  nativeFolderToken: appearance?.nativeFolderToken,
  devRpcUrl: appearance?.devRpcUrl,
  desktopBrowser() {
    const bridge = host?.piDesktopBrowser;
    if (bridge?.partition && host?.customElements.get("webview")) return bridge;
  },
  desktopPower() {
    return host?.piDesktopPower;
  },
  applyTheme(theme: PlatformTheme) {
    try {
      localStorage.setItem(themeStorageKey, theme);
    } catch {
      // The current theme still applies when browser storage is unavailable.
    }
    document.documentElement.dataset.piStartupTheme = theme;
    appearance?.setTheme(theme);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
    };
    apply();
    if (theme === "system") {
      media.addEventListener("change", apply);
      return () => media.removeEventListener("change", apply);
    }
  },
  canScanPairing() {
    return kind === "mobile" && !!host?.ReactNativeWebView;
  },
  scanPairing() {
    if (kind === "mobile") host?.ReactNativeWebView?.postMessage(scanPairingMessage);
  },
  openExternal(url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
  },
  initialize() {
    const { dataset } = document.documentElement;
    dataset.piClient = kind;
    if (appearance) {
      dataset.piOs = appearance.platform;
      if (appearance.backdrop && appearance.backdrop !== "opaque")
        dataset.piWindowBackdrop = appearance.backdrop;
    }
    if (page && kind === "mobile" && hasPairingFragment(page)) {
      const pairing = readPairing(page);
      page.hash = "";
      history.replaceState(history.state, "", page.href);
      return pairing;
    }
    return null;
  },
};
