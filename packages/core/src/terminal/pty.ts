import { chmodSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import * as pty from "node-pty";

const require = createRequire(import.meta.url);
let helperChecked = false;

/**
 * pnpm 默认不执行依赖的安装脚本，node-pty 预编译包里的 spawn-helper 因此可能缺少执行权限，
 * 启动前补上，否则 spawn 会以 posix_spawnp failed 失败。
 */
function ensureSpawnHelperExecutable() {
  if (helperChecked || process.platform === "win32") return;
  helperChecked = true;
  const root = dirname(require.resolve("node-pty/package.json"));
  try {
    chmodSync(join(root, "prebuilds", `${process.platform}-${process.arch}`, "spawn-helper"), 0o755);
  } catch {
    // 源码编译的安装没有预编译目录，此时 helper 已有正确权限。
  }
}

export type Pty = pty.IPty;

interface PtyOptions {
  shell: string;
  cwd: string;
  cols: number;
  rows: number;
  env: Record<string, string>;
}

export function spawnPty({ shell, cwd, cols, rows, env }: PtyOptions): Pty {
  ensureSpawnHelperExecutable();
  const args = process.platform === "win32" ? [] : ["-l"];
  return pty.spawn(shell, args, { name: "xterm-256color", cwd, cols, rows, env, encoding: "utf8" });
}
