import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { access, readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { posix, win32 } from "node:path";
import { promisify } from "node:util";
import type { OpenApplication, OpenApplicationId } from "@pi-desktop/protocol";
import { editors } from "./catalog.js";

type Launch =
  | { kind: "file-manager" }
  | { kind: "bundle"; path: string }
  | { kind: "editor"; command: string }
  | { kind: "console"; command: string; interpreter: string }
  | { kind: "terminal"; command: string; directoryFlag?: string };

export interface ResolvedApplication {
  application: OpenApplication;
  launch: Launch;
  iconPath?: string;
}

type Platform = "darwin" | "win32" | "linux";
type Probe = {
  file(path: string): Promise<boolean>;
  folder(path: string): Promise<boolean>;
  children(path: string): Promise<string[]>;
  registeredWindowsApp?(exe: string): Promise<string | undefined>;
};

const hostProbe: Probe = {
  file: async (path) => {
    if (!(await stat(path).catch(() => undefined))?.isFile()) return false;
    return access(path, constants.X_OK).then(
      () => true,
      () => false,
    );
  },
  folder: async (path) => (await stat(path).catch(() => undefined))?.isDirectory() ?? false,
  children: async (path) =>
    (await readdir(path, { withFileTypes: true }).catch(() => []))
      .filter((item) => item.isDirectory())
      .map((item) => item.name),
  registeredWindowsApp: async (exe) => {
    const system = process.env.SystemRoot;
    if (!system) return;
    const key = `Software\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exe}`;
    for (const hive of ["HKCU", "HKLM"]) {
      const result = await promisify(execFile)(
        win32.join(system, "System32", "reg.exe"),
        ["query", `${hive}\\${key}`, "/ve"],
        { timeout: 1000, windowsHide: true },
      ).catch(() => undefined);
      const value = result?.stdout
        .match(/\bREG_(?:EXPAND_)?SZ[ \t]+([^\r\n]+)/u)?.[1]
        .trim()
        .replace(/^"|"$/gu, "")
        .replace(/%([^%]+)%/gu, (match, key: string) => process.env[key] ?? match);
      if (
        value &&
        win32.isAbsolute(value) &&
        win32.basename(value).toLowerCase() === exe.toLowerCase() &&
        (await hostProbe.file(value))
      )
        return value;
    }
  },
};

function target(
  id: OpenApplicationId,
  name: string,
  kind: OpenApplication["kind"],
  launch: Launch,
  iconPath?: string,
): ResolvedApplication {
  return { application: { id, name, kind }, launch, iconPath };
}

async function firstPath(paths: readonly string[], exists: (path: string) => Promise<boolean>) {
  for (const path of paths) {
    if (await exists(path)) return path;
  }
}

export async function resolveOpenApplications(
  platform: NodeJS.Platform = process.platform,
  env: NodeJS.ProcessEnv = process.env,
  home = homedir(),
  probe: Probe = hostProbe,
): Promise<ResolvedApplication[]> {
  if (platform !== "darwin" && platform !== "win32" && platform !== "linux") return [];
  const path = platform === "win32" ? win32 : posix;
  const searchPaths = (env.PATH ?? env.Path ?? "")
    .split(path.delimiter)
    .filter((entry) => path.isAbsolute(entry));
  const findCommand = (name: string, extra: readonly string[] = []) =>
    firstPath([...searchPaths.map((dir) => path.join(dir, name)), ...extra], probe.file);
  const findBundle = (names: readonly string[]) =>
    firstPath(
      ["/Applications", path.join(home, "Applications"), "/System/Applications/Utilities"].flatMap((dir) =>
        names.map((name) => path.join(dir, name)),
      ),
      probe.folder,
    );
  const builtin = fileManager(platform, env);

  const applications = await Promise.all(
    editors.map(async (entry) => {
      if (platform === "darwin") {
        const bundle = await findBundle(entry.bundles);
        return bundle
          ? target(entry.id, entry.name, "editor", { kind: "bundle", path: bundle }, bundle)
          : undefined;
      }
      if (platform === "linux") {
        const cli = await findCommand(entry.linux, [
          path.join(home, ".local", "bin", entry.linux),
          path.join("/snap/bin", entry.linux),
          ...(entry.jetBrains
            ? [path.join(home, ".local", "share", "JetBrains", "Toolbox", "scripts", entry.linux)]
            : []),
        ]);
        return cli ? target(entry.id, entry.name, "editor", { kind: "editor", command: cli }) : undefined;
      }

      const roots = [
        env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, "Programs"),
        env.ProgramFiles,
        env["ProgramFiles(x86)"],
      ].filter((root): root is string => !!root && path.isAbsolute(root));
      const candidates = roots.flatMap((root) =>
        (entry.windowsDirectories ?? []).map((directory) => path.join(root, directory, entry.windows)),
      );
      if (entry.jetBrains) {
        const installs = [env.ProgramFiles && path.join(env.ProgramFiles, "JetBrains"), roots[0]].filter(
          (root): root is string => !!root && path.isAbsolute(root),
        );
        for (const install of installs) {
          const directories = (await probe.children(install))
            .filter((name) => name.toLowerCase().startsWith(entry.name.toLowerCase()))
            .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
          candidates.push(
            ...directories.map((directory) => path.join(install, directory, "bin", entry.windows)),
          );
        }
      }
      const executable =
        (await findCommand(entry.windows, [
          ...candidates,
          ...searchPaths
            .filter((dir) => path.basename(dir).toLowerCase() === "bin")
            .map((dir) => path.join(path.dirname(dir), entry.windows)),
        ])) ?? (await probe.registeredWindowsApp?.(entry.windows));
      return executable
        ? target(entry.id, entry.name, "editor", { kind: "editor", command: executable }, executable)
        : undefined;
    }),
  );

  const terminals: ResolvedApplication[] = [];
  if (platform === "darwin") {
    for (const [id, name] of [
      ["ghostty", "Ghostty"],
      ["kitty", "kitty"],
      ["terminal", "Terminal"],
    ] as const) {
      const bundle =
        name === "Terminal"
          ? await firstPath(
              ["/System/Applications/Utilities/Terminal.app", "/Applications/Utilities/Terminal.app"],
              probe.folder,
            )
          : await findBundle([`${name}.app`]);
      if (bundle) terminals.push(target(id, name, "terminal", { kind: "bundle", path: bundle }, bundle));
    }
  } else if (platform === "win32") {
    const wt = await findCommand(
      "wt.exe",
      env.LOCALAPPDATA ? [path.join(env.LOCALAPPDATA, "Microsoft", "WindowsApps", "wt.exe")] : [],
    );
    if (wt)
      terminals.push(
        target(
          "windows-terminal",
          "Windows Terminal",
          "terminal",
          { kind: "terminal", command: wt, directoryFlag: "-d" },
          wt,
        ),
      );
    if (env.SystemRoot) {
      const cmd = path.join(env.SystemRoot, "System32", "cmd.exe");
      const consoleHost = path.join(env.SystemRoot, "System32", "conhost.exe");
      if ((await probe.file(cmd)) && (await probe.file(consoleHost)))
        terminals.push(
          target(
            "command-prompt",
            "Command Prompt",
            "terminal",
            { kind: "console", command: consoleHost, interpreter: cmd },
            cmd,
          ),
        );
    }
  } else {
    const linuxTerminals = [
      ["ghostty", "Ghostty", "--working-directory="],
      ["kitty", "kitty", "--directory"],
      ["xdg-terminal-exec", "Terminal"],
      ["gnome-terminal", "GNOME Terminal", "--working-directory="],
      ["kgx", "GNOME Console", "--working-directory="],
      ["konsole", "Konsole", "--workdir"],
      ["xfce4-terminal", "Xfce Terminal", "--working-directory="],
      ["x-terminal-emulator", "Terminal"],
      ["xterm", "XTerm"],
    ] as const;
    for (const [command, name, directoryFlag] of linuxTerminals) {
      const id = command === "ghostty" || command === "kitty" ? command : "terminal";
      if (terminals.some((item) => item.application.id === id)) continue;
      const executable = await findCommand(command);
      if (executable)
        terminals.push(
          target(id, name, "terminal", { kind: "terminal", command: executable, directoryFlag }),
        );
    }
  }
  return [builtin, ...applications.filter((item) => item !== undefined), ...terminals];
}

function fileManager(platform: Platform, env: NodeJS.ProcessEnv) {
  const launch = { kind: "file-manager" } as const;
  if (platform === "darwin")
    return target("finder", "Finder", "file-manager", launch, "/System/Library/CoreServices/Finder.app");
  if (platform === "win32")
    return target(
      "explorer",
      "File Explorer",
      "file-manager",
      launch,
      env.SystemRoot ? win32.join(env.SystemRoot, "explorer.exe") : undefined,
    );
  return target("file-manager", "File Manager", "file-manager", launch);
}
