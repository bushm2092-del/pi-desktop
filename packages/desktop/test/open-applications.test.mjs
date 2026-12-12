import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveOpenApplications } from "../dist/applications/resolve.js";

function installations(files = [], folders = [], directories = {}, registry = {}) {
  return {
    file: async (path) => files.includes(path),
    folder: async (path) => folders.includes(path),
    children: async (path) => directories[path] ?? [],
    registeredWindowsApp: async (exe) => registry[exe],
  };
}

test("macOS uses Finder and finds system, user and shared application bundles", async () => {
  const probe = installations(
    [],
    [
      "/Applications/Cursor.app",
      "/Users/test/Applications/PyCharm.app",
      "/System/Applications/Utilities/Terminal.app",
    ],
  );
  const apps = await resolveOpenApplications("darwin", {}, "/Users/test", probe);
  assert.deepEqual(
    apps.map(({ application }) => application.id),
    ["finder", "cursor", "pycharm", "terminal"],
  );
  assert.deepEqual(apps[2].launch, { kind: "bundle", path: "/Users/test/Applications/PyCharm.app" });
});

test("Windows finds installed editors, Explorer and Windows Terminal without a shell command", async () => {
  const command = String.raw`C:\Users\test\AppData\Local\Microsoft\WindowsApps\wt.exe`;
  const jetBrains = String.raw`C:\Program Files\JetBrains`;
  const env = {
    SystemRoot: String.raw`C:\Windows`,
    ProgramFiles: String.raw`C:\Program Files`,
    LOCALAPPDATA: String.raw`C:\Users\test\AppData\Local`,
  };
  const probe = installations(
    [
      command,
      `${jetBrains}\\GoLand 2026.1\\bin\\goland64.exe`,
      `${jetBrains}\\GoLand 2026.2\\bin\\goland64.exe`,
      String.raw`C:\Windows\System32\cmd.exe`,
      String.raw`C:\Windows\System32\conhost.exe`,
    ],
    [],
    { [jetBrains]: ["GoLand 2026.1", "GoLand 2026.2"] },
    { "Code.exe": String.raw`D:\VS Code\Code.exe` },
  );
  const apps = await resolveOpenApplications("win32", env, String.raw`C:\Users\test`, probe);
  assert.deepEqual(
    apps.map(({ application }) => application.id),
    ["explorer", "vscode", "goland", "windows-terminal", "command-prompt"],
  );
  assert.equal(apps[2].launch.command, `${jetBrains}\\GoLand 2026.2\\bin\\goland64.exe`);
  assert.deepEqual(apps[3].launch, { kind: "terminal", command, directoryFlag: "-d" });
  assert.deepEqual(apps[4].launch, {
    kind: "console",
    command: String.raw`C:\Windows\System32\conhost.exe`,
    interpreter: String.raw`C:\Windows\System32\cmd.exe`,
  });
});

test("Linux uses the desktop file manager and a terminal that can open at the requested directory", async () => {
  const probe = installations([
    "/usr/bin/code",
    "/usr/bin/konsole",
    "/usr/bin/ghostty",
    "/home/test/.local/share/JetBrains/Toolbox/scripts/pycharm",
    "relative/cursor",
  ]);
  const apps = await resolveOpenApplications("linux", { PATH: "relative:/usr/bin" }, "/home/test", probe);
  assert.deepEqual(
    apps.map(({ application }) => application.id),
    ["file-manager", "vscode", "pycharm", "ghostty", "terminal"],
  );
  assert.deepEqual(apps[4].launch, {
    kind: "terminal",
    command: "/usr/bin/konsole",
    directoryFlag: "--workdir",
  });
});
