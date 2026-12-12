import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { shell } from "electron";
import type { FileLocation, OpenApplication, OpenApplicationId } from "@pi-desktop/protocol";
import { applicationIcon } from "./icons.js";
import { resolveOpenApplications } from "./resolve.js";

type Catalog = Awaited<ReturnType<typeof resolveOpenApplications>>;
let catalog: { expires: number; result: Promise<Catalog> } | undefined;

function availableApplications() {
  if (!catalog || catalog.expires <= Date.now()) {
    catalog = { expires: Date.now() + 10_000, result: resolveOpenApplications() };
  }
  return catalog.result;
}

export async function listOpenApplications(): Promise<OpenApplication[]> {
  return Promise.all(
    (await availableApplications()).map(async (target) => {
      const icon = await applicationIcon(target);
      return icon ? { ...target.application, icon } : target.application;
    }),
  );
}

export async function openInApplication(path: string, id: OpenApplicationId, location?: FileLocation) {
  if (!isAbsolute(path)) throw new Error("A local path is required");
  const [available, file] = await Promise.all([availableApplications(), stat(path)]);
  const target = available.find(({ application }) => application.id === id);
  if (!target || (!file.isDirectory() && !file.isFile())) throw new Error("Open target is unavailable");

  const { launch } = target;
  if (location && file.isFile() && (id === "vscode" || id === "vscode-insiders")) {
    const args = ["--goto", `${path}:${location.line}:${location.column ?? 1}`];
    if (launch.kind === "editor") return launchDetached(launch.command, args);
    if (launch.kind === "bundle") {
      const command = id === "vscode" ? "code" : "code-insiders";
      return launchDetached(join(launch.path, "Contents", "Resources", "app", "bin", command), args);
    }
  }
  if (launch.kind === "file-manager") {
    if (file.isFile()) {
      shell.showItemInFolder(path);
    } else {
      const error = await shell.openPath(path);
      if (error) throw new Error(error);
    }
    return;
  }

  const directory = file.isDirectory() ? path : dirname(path);
  if (launch.kind === "bundle") {
    await launchDetached("/usr/bin/open", [
      "-a",
      launch.path,
      target.application.kind === "terminal" ? directory : path,
    ]);
  } else if (launch.kind === "editor") {
    await launchDetached(launch.command, [path]);
  } else if (launch.kind === "console") {
    // Let Console Host supply the interactive console instead of inheriting Pi's stdio.
    await launchDetached(launch.command, [launch.interpreter, "/d"], directory);
  } else {
    const flag = launch.directoryFlag;
    const args = !flag ? [] : flag.endsWith("=") ? [flag + directory] : [flag, directory];
    await launchDetached(launch.command, args, directory);
  }
}

function launchDetached(command: string, args: string[], cwd = homedir()) {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) =>
        !/^(?:ELECTRON_RUN_AS_NODE|PI_DESKTOP_)/iu.test(name) &&
        !/(?:TOKEN|SECRET|PASSWORD|API_?KEY|CREDENTIAL)/iu.test(name),
    ),
  );
  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { cwd, env, detached: true, stdio: "ignore" });
    const timer = setTimeout(() => finish(), 500);
    function finish(error?: Error) {
      clearTimeout(timer);
      child.unref();
      if (error) reject(error);
      else resolve();
    }
    child.once("error", finish);
    child.once("exit", (code) =>
      finish(code === 0 ? undefined : new Error("The application could not be opened")),
    );
  });
}
