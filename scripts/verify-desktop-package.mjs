import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { accessSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const release = fileURLToPath(new URL("../packages/desktop/release/", import.meta.url));
const archSuffix = process.arch === "x64" ? "" : `-${process.arch}`;
const platforms = {
  darwin: {
    extension: ".dmg",
    resources: `mac${archSuffix}/Pi Desktop.app/Contents/Resources`,
    electron: `mac${archSuffix}/Pi Desktop.app/Contents/MacOS/Pi Desktop`,
  },
  win32: {
    extension: ".exe",
    resources: `win${archSuffix}-unpacked/resources`,
    electron: `win${archSuffix}-unpacked/Pi Desktop.exe`,
  },
  linux: {
    extension: ".AppImage",
    resources: `linux${archSuffix}-unpacked/resources`,
    electron: `linux${archSuffix}-unpacked/pi-desktop`,
  },
};
const platform = platforms[process.platform];
const resources = join(release, platform.resources);
accessSync(join(resources, "icon.png"));
execFileSync(
  join(release, platform.electron),
  [
    "--input-type=module",
    "--eval",
    `
    import { join } from "node:path";
    import { pathToFileURL } from "node:url";
    const root = process.argv[1];
    const { startServer } = await import(pathToFileURL(join(root, "server", "dist", "server.js")).href);
    const server = await startServer({ port: 0, databasePath: ":memory:", webRoot: join(root, "web") });
    try {
      const page = await fetch(server.url);
      if (!page.ok || !(await page.text()).includes('name="pi-rpc-token"')) {
        throw new Error("The packaged backend did not serve Pi Desktop");
      }
      console.log("Packaged backend and web UI passed the smoke check");
    } finally {
      await server.close();
    }
  `,
    resources,
  ],
  { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, stdio: "inherit", timeout: 30_000 },
);

const [name, extra] = readdirSync(release).filter((file) => file.endsWith(platform.extension));
if (!name || extra) throw new Error(`Expected one ${platform.extension} package in ${release}`);
const artifact = join(release, name);
if (process.platform === "darwin") execFileSync("hdiutil", ["verify", artifact], { stdio: "inherit" });
const checksum = createHash("sha256").update(readFileSync(artifact)).digest("hex");
writeFileSync(`${artifact}.sha256`, `${checksum}  ${name}\n`);
