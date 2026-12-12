import { execFile } from "node:child_process";
import { readFile, stat } from "node:fs/promises";
import { basename, extname } from "node:path";
import { promisify } from "node:util";
import { app, nativeImage } from "electron";
import type { OpenApplication } from "@pi-desktop/protocol";
import { bundleIconPng } from "./bundle-icon.js";
import { findDesktopIcon } from "./desktop-icon.js";
import type { ResolvedApplication } from "./resolve.js";

const desktopIds: Partial<Record<OpenApplication["id"], readonly string[]>> = {
  cursor: ["cursor", "com.cursor.Cursor"],
  vscode: ["code", "com.visualstudio.code"],
  "vscode-insiders": ["code-insiders", "com.visualstudio.code-insiders"],
  windsurf: ["windsurf"],
  zed: ["dev.zed.Zed", "zed"],
  intellij: [
    "jetbrains-idea",
    "com.jetbrains.IntelliJ-IDEA-Community",
    "com.jetbrains.IntelliJ-IDEA-Ultimate",
  ],
  pycharm: ["jetbrains-pycharm", "com.jetbrains.PyCharm-Community", "com.jetbrains.PyCharm-Professional"],
  webstorm: ["jetbrains-webstorm", "com.jetbrains.WebStorm"],
  goland: ["jetbrains-goland", "com.jetbrains.GoLand"],
  rustrover: ["jetbrains-rustrover", "com.jetbrains.RustRover"],
  ghostty: ["com.mitchellh.ghostty", "ghostty"],
  kitty: ["kitty"],
};

const linuxTerminals: Record<string, string> = {
  "gnome-terminal": "org.gnome.Terminal",
  kgx: "org.gnome.Console",
  konsole: "org.kde.konsole",
  "xfce4-terminal": "xfce4-terminal",
  xterm: "xterm",
};

async function linuxIcon(target: ResolvedApplication) {
  let candidates = desktopIds[target.application.id] ?? [];
  if (target.launch.kind === "file-manager") {
    const preferred = await promisify(execFile)(
      "/usr/bin/xdg-mime",
      ["query", "default", "inode/directory"],
      {
        timeout: 1000,
      },
    ).then(
      ({ stdout }) => stdout.trim(),
      () => "",
    );
    candidates = [preferred, "org.gnome.Nautilus", "org.kde.dolphin", "thunar", "nemo", "pcmanfm"];
  } else if (target.launch.kind === "terminal" && target.application.id === "terminal") {
    const command = basename(target.launch.command);
    candidates = [linuxTerminals[command] ?? command];
  }
  const path = await findDesktopIcon(candidates);
  if (!path) return;
  if (extname(path).toLowerCase() === ".svg") {
    const file = await readFile(path);
    // SVGs are sent as passive images, like the upstream icon route.
    if (file.length <= 24 * 1024 && /<svg\b/iu.test(file.toString("utf8")))
      return `data:image/svg+xml;base64,${file.toString("base64")}`;
    return;
  }
  const icon = nativeImage.createFromPath(path);
  return icon.isEmpty() ? undefined : icon.resize({ width: 32, height: 32 }).toDataURL();
}

export async function applicationIcon(target: ResolvedApplication): Promise<string | undefined> {
  try {
    const path = target.iconPath;
    if (process.platform === "darwin" && path) {
      const image = await bundleIconPng(path);
      return image && `data:image/png;base64,${image.toString("base64")}`;
    }
    if (process.platform === "win32" && path && (await stat(path)).size > 0) {
      // Windows extracts the icon embedded in the executable, including Explorer.
      const icon = await app.getFileIcon(path, { size: "normal" });
      return icon.isEmpty() ? undefined : icon.resize({ width: 32, height: 32 }).toDataURL();
    }
    if (process.platform === "linux") return await linuxIcon(target);
  } catch {
    // If an application has no readable artwork, the UI shows its category glyph.
  }
}
