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
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = resolve(root, process.argv[2] ?? "release/relay");
const name = `pi-relay-${process.platform}-${process.arch}`;
const archiveName = `${name}.tar.gz`;
const temporary = mkdtempSync(join(tmpdir(), "pi-relay-package-"));
const staged = join(temporary, "pi-relay");
const archive = join(temporary, archiveName);
const run = (command, args, options = {}) =>
  execFileSync(command, args, { cwd: root, stdio: "inherit", ...options });

try {
  run("pnpm", ["build:relay"]);
  try {
    run("pnpm", [
      "--filter",
      "@pi-desktop/relay",
      "deploy",
      "--prod",
      "--legacy",
      "--ignore-scripts",
      staged,
    ]);
  } finally {
    // Legacy deploy updates the workspace's dependency mode even when the destination is temporary.
    run("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts"], {
      env: { ...process.env, CI: "true" },
    });
  }

  const binary = join(staged, "bin", "node");
  mkdirSync(join(staged, "bin"));
  copyFileSync(process.execPath, binary);
  chmodSync(binary, 0o755);
  run("tar", ["-czf", archive, "-C", temporary, "pi-relay"], {
    env: { ...process.env, COPYFILE_DISABLE: "1" },
  });

  const unpacked = join(temporary, "verify");
  mkdirSync(unpacked);
  run("tar", ["-xzf", archive, "-C", unpacked]);
  const packaged = join(unpacked, "pi-relay");
  run(
    join(packaged, "bin", "node"),
    [
      "--input-type=module",
      "--eval",
      `
      import { pathToFileURL } from "node:url";
      const { startRelay } = await import(pathToFileURL(process.argv[1]).href);
      const relay = await startRelay({ databasePath: ":memory:", port: 0 });
      try {
        const response = await fetch("http://127.0.0.1:" + relay.port + "/healthz");
        if (!response.ok || (await response.text()) !== "ok") throw new Error("Packaged relay health check failed");
        console.log("Packaged relay health check passed");
      } finally {
        await relay.close();
      }
    `,
      join(packaged, "dist", "relay.js"),
    ],
    { timeout: 15_000 },
  );

  const checksum = createHash("sha256").update(readFileSync(archive)).digest("hex");
  mkdirSync(output, { recursive: true });
  copyFileSync(archive, join(output, archiveName));
  writeFileSync(join(output, `${archiveName}.sha256`), `${checksum}  ${archiveName}\n`);
  console.log(join(output, archiveName));
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
