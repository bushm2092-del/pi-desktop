import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const target = fileURLToPath(new URL("../packages/desktop/backend", import.meta.url));
const root = fileURLToPath(new URL("../", import.meta.url));
const options = { cwd: root, stdio: "inherit" };
const pnpm = process.env.npm_execpath;
if (!pnpm) throw new Error("Run this script through pnpm package:desktop");

rmSync(target, { recursive: true, force: true });
try {
  // A hoisted deployment keeps the bundled runtime independent of workspace links.
  execFileSync(
    process.execPath,
    [
      pnpm,
      "--filter",
      "@pi-desktop/server",
      "deploy",
      "--prod",
      "--legacy",
      "--config.node-linker=hoisted",
      target,
    ],
    options,
  );
} finally {
  // Legacy deploy records production-only dependency state even though it writes to a separate directory.
  execFileSync(process.execPath, [pnpm, "install", "--frozen-lockfile"], {
    ...options,
    env: { ...process.env, CI: "true" },
  });
}

if (process.platform === "linux") {
  // node-pty ships macOS and Windows binaries. Build the Linux addon in the staged tree.
  const requireFromCore = createRequire(
    new URL("../packages/desktop/backend/node_modules/@pi-desktop/core/package.json", import.meta.url),
  );
  const cwd = dirname(requireFromCore.resolve("node-pty/package.json"));
  execFileSync("npm", ["run", "install"], { cwd, stdio: "inherit" });
}
