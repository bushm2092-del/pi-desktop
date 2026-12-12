import type { OpenApplicationId } from "@pi-desktop/protocol";

interface EditorApplication {
  id: OpenApplicationId;
  name: string;
  bundles: readonly string[];
  linux: string;
  windows: string;
  windowsDirectories?: readonly string[];
  jetBrains?: boolean;
}

function jetBrains(
  id: OpenApplicationId,
  name: string,
  linux: string,
  windows: string,
  ...bundles: string[]
): EditorApplication {
  return { id, name, linux, windows, bundles, jetBrains: true };
}

export const editors: readonly EditorApplication[] = [
  {
    id: "cursor",
    name: "Cursor",
    bundles: ["Cursor.app"],
    linux: "cursor",
    windows: "Cursor.exe",
    windowsDirectories: ["cursor"],
  },
  {
    id: "vscode",
    name: "VS Code",
    bundles: ["Visual Studio Code.app"],
    linux: "code",
    windows: "Code.exe",
    windowsDirectories: ["Microsoft VS Code"],
  },
  {
    id: "vscode-insiders",
    name: "VS Code Insiders",
    bundles: ["Visual Studio Code - Insiders.app"],
    linux: "code-insiders",
    windows: "Code - Insiders.exe",
    windowsDirectories: ["Microsoft VS Code Insiders"],
  },
  {
    id: "windsurf",
    name: "Windsurf",
    bundles: ["Windsurf.app"],
    linux: "windsurf",
    windows: "Windsurf.exe",
    windowsDirectories: ["Windsurf"],
  },
  {
    id: "zed",
    name: "Zed",
    bundles: ["Zed.app"],
    linux: "zed",
    windows: "zed.exe",
    windowsDirectories: ["Zed"],
  },
  jetBrains("intellij", "IntelliJ IDEA", "idea", "idea64.exe", "IntelliJ IDEA.app", "IntelliJ IDEA CE.app"),
  jetBrains("pycharm", "PyCharm", "pycharm", "pycharm64.exe", "PyCharm.app", "PyCharm CE.app"),
  jetBrains("webstorm", "WebStorm", "webstorm", "webstorm64.exe", "WebStorm.app"),
  jetBrains("goland", "GoLand", "goland", "goland64.exe", "GoLand.app"),
  jetBrains("rustrover", "RustRover", "rustrover", "rustrover64.exe", "RustRover.app"),
];
