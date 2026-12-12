import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const architecture = { x64: "amd64", arm64: "arm64" }[process.arch];
if (process.platform !== "linux" || !architecture)
  throw new Error("请在 Linux x64 或 ARM64 上运行 pnpm package:server。");
const root = fileURLToPath(new URL("../", import.meta.url));
const output = resolve(root, process.argv[2] ?? "release/server");
const { version } = JSON.parse(readFileSync(join(root, "packages/cli/package.json"), "utf8"));
const filename = `pi-desktop-server_${version}_${architecture}.deb`;
const temporary = mkdtempSync(join(tmpdir(), "pi-desktop-server-"));
const payload = join(temporary, "package");
const installation = join(payload, "opt", "pi-desktop-server");
const cli = join(installation, "app");
const node = join(installation, "bin", "node");
const executable = join(payload, "usr", "bin", "pid");
const control = join(payload, "DEBIAN");
const archive = join(temporary, filename);
const run = (command, args, options = {}) =>
  execFileSync(command, args, { cwd: root, stdio: "inherit", ...options });

try {
  run("pnpm", ["build:server"]);
  run("pnpm", ["build:cli"]);
  mkdirSync(installation, { recursive: true });
  try {
    run("pnpm", [
      "--filter",
      "@pi-desktop/cli",
      "deploy",
      "--prod",
      "--legacy",
      "--ignore-scripts",
      "--config.node-linker=hoisted",
      cli,
    ]);
  } finally {
    // Legacy deploy writes production dependency settings in the workspace.
    run("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts"], {
      env: { ...process.env, CI: "true" },
    });
  }

  const fromCore = createRequire(join(cli, "node_modules/@pi-desktop/core/package.json"));
  const pty = dirname(fromCore.resolve("node-pty/package.json"));
  run("npm", ["run", "install"], { cwd: pty });
  mkdirSync(dirname(node), { recursive: true });
  copyFileSync(process.execPath, node);
  chmodSync(node, 0o755);
  mkdirSync(dirname(executable), { recursive: true });
  writeFileSync(
    executable,
    '#!/bin/sh\nexec /opt/pi-desktop-server/bin/node /opt/pi-desktop-server/app/dist/index.js "$@"\n',
    { mode: 0o755 },
  );
  mkdirSync(control);
  writeFileSync(
    join(control, "control"),
    `Package: pi-desktop-server
Version: ${version}
Section: devel
Priority: optional
Architecture: ${architecture}
Depends: libc6 (>= 2.28), libstdc++6
Maintainer: Pi Desktop contributors
Description: Pi Desktop headless server and pid CLI
`,
  );
  run(node, [join(cli, "dist", "index.js"), "server", "--help"]);
  run(node, [join(cli, "dist", "index.js"), "pair", "--help"]);
  run(node, ["-e", "require('node-pty')"], { cwd: pty });

  run("dpkg-deb", ["--root-owner-group", "--build", payload, archive]);
  const checksum = createHash("sha256").update(readFileSync(archive)).digest("hex");
  mkdirSync(output, { recursive: true });
  copyFileSync(archive, join(output, filename));
  writeFileSync(join(output, `${filename}.sha256`), `${checksum}  ${filename}\n`);
  console.log(join(output, filename));
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
