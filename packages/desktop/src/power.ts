import { powerSaveBlocker, type BrowserWindow, type IpcMainInvokeEvent } from "electron";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { DesktopPowerMode } from "@pi-desktop/platform/desktop";

function isPowerMode(value: unknown): value is DesktopPowerMode {
  return value === "system" || value === "keep-awake" || value === "keep-display-on";
}

function readMode(path: string): DesktopPowerMode {
  try {
    const value = readFileSync(path, "utf8").trim();
    if (isPowerMode(value)) return value;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error(error);
  }
  return "system";
}

function startBlocker(mode: DesktopPowerMode) {
  if (mode === "system") return;
  return powerSaveBlocker.start(
    mode === "keep-display-on" ? "prevent-display-sleep" : "prevent-app-suspension",
  );
}

function stopBlocker(id: number | undefined) {
  if (id !== undefined) powerSaveBlocker.stop(id);
}

export function startDesktopPower(path: string) {
  let mode = readMode(path);
  let blocker = startBlocker(mode);
  let disposed = false;

  return {
    getMode: () => mode,
    setMode(next: DesktopPowerMode) {
      if (disposed) throw new Error("Desktop power management has stopped");
      if (mode === next) return mode;
      const nextBlocker = startBlocker(next);
      try {
        mkdirSync(dirname(path), { recursive: true });
        const temporary = `${path}.tmp`;
        writeFileSync(temporary, `${next}\n`, { mode: 0o600 });
        renameSync(temporary, path);
      } catch (error) {
        stopBlocker(nextBlocker);
        throw error;
      }
      stopBlocker(blocker);
      blocker = nextBlocker;
      mode = next;
      return mode;
    },
    dispose() {
      disposed = true;
      stopBlocker(blocker);
      blocker = undefined;
    },
  };
}

export function bindDesktopPower(
  window: BrowserWindow,
  url: string,
  power: ReturnType<typeof startDesktopPower>,
) {
  const origin = new URL(url).origin;
  const contents = window.webContents;
  function checkSender({ senderFrame }: IpcMainInvokeEvent) {
    if (senderFrame !== contents.mainFrame || senderFrame?.origin !== origin) {
      throw new Error("Invalid desktop power request");
    }
  }

  contents.ipc.handle("pi:power:get-mode", (event) => {
    checkSender(event);
    return power.getMode();
  });
  contents.ipc.handle("pi:power:set-mode", (event, mode: unknown) => {
    checkSender(event);
    if (!isPowerMode(mode)) throw new Error("Invalid desktop power mode");
    return power.setMode(mode);
  });
}
