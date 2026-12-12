import { app, nativeTheme, type BrowserWindow, type BrowserWindowConstructorOptions } from "electron";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { release } from "node:os";

type WindowBackdrop = "vibrancy" | "acrylic" | "alpha" | "opaque";

function cachedThemePath() {
  return join(app.getPath("userData"), "startup-theme");
}

export function restoreStartupTheme() {
  let theme = "light";
  try {
    theme = readFileSync(cachedThemePath(), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error(error);
  }
  nativeTheme.themeSource = theme === "dark" || theme === "system" ? theme : "light";
}

function captionSymbolColor() {
  return nativeTheme.shouldUseDarkColors ? "#f7f7f7" : "#181818";
}

export function windowAppearance(): { backdrop: WindowBackdrop; options: BrowserWindowConstructorOptions } {
  const backgroundColor = "#00000000";
  switch (process.platform) {
    case "darwin":
      return {
        backdrop: "vibrancy",
        options: {
          titleBarStyle: "hiddenInset",
          trafficLightPosition: { x: 17, y: 16 },
          vibrancy: "menu",
          visualEffectState: "active",
          backgroundColor,
        },
      };
    case "win32": {
      // Electron exposes system backdrop materials starting with Windows 11 22H2.
      const [major, , build] = release().split(".").map(Number);
      if (major > 10 || (major === 10 && build >= 22621)) {
        return {
          backdrop: "acrylic",
          options: {
            autoHideMenuBar: true,
            titleBarStyle: "hidden",
            titleBarOverlay: { color: backgroundColor, symbolColor: captionSymbolColor(), height: 46 },
            backgroundMaterial: "acrylic",
            backgroundColor,
          },
        };
      }
      return { backdrop: "opaque", options: {} };
    }
    case "linux":
      return { backdrop: "alpha", options: { transparent: true, backgroundColor } };
    default:
      return { backdrop: "opaque", options: {} };
  }
}

export function bindWindowAppearance(window: BrowserWindow, url: string, backdrop: WindowBackdrop) {
  const origin = new URL(url).origin;
  const contents = window.webContents;
  contents.ipc.on("pi:appearance:set-theme", (event, theme: unknown) => {
    const frame = event.senderFrame;
    if (frame !== contents.mainFrame || frame?.origin !== origin) return;
    if (theme === "system" || theme === "light" || theme === "dark") {
      if (theme === nativeTheme.themeSource) return;
      nativeTheme.themeSource = theme;
      const path = cachedThemePath();
      try {
        writeFileSync(path + ".tmp", theme);
        renameSync(path + ".tmp", path);
      } catch (error) {
        console.error(error);
      }
    }
  });

  if (backdrop === "acrylic") {
    const updateCaption = () => window.setTitleBarOverlay({ symbolColor: captionSymbolColor() });
    nativeTheme.on("updated", updateCaption);
    window.once("closed", () => nativeTheme.off("updated", updateCaption));
  }
}
