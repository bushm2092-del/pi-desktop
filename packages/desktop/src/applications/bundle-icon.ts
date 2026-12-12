import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

/** Like DSH, extract the bundle artwork rather than the shell's generic .app icon. */
export async function bundleIconPng(bundle: string): Promise<Buffer | undefined> {
  const contents = join(bundle, "Contents");
  const resources = join(contents, "Resources");
  const plist = join(contents, "Info.plist");
  const result = await exec("/usr/bin/plutil", ["-extract", "CFBundleIconFile", "raw", "-o", "-", plist], {
    timeout: 2000,
  }).catch(() => undefined);
  const declared = result?.stdout.trim();
  const namedIcon =
    declared && basename(declared) === declared
      ? join(resources, /\.icns$/iu.test(declared) ? declared : `${declared}.icns`)
      : undefined;
  const fallback = async () => {
    const name = (await readdir(resources).catch(() => [])).find((name) => /\.icns$/iu.test(name));
    return name && join(resources, name);
  };
  const icon =
    namedIcon && (await stat(namedIcon).catch(() => undefined))?.isFile() ? namedIcon : await fallback();
  if (!icon) return;

  const directory = await mkdtemp(join(tmpdir(), "pi-open-app-icon-"));
  try {
    const png = join(directory, "icon.png");
    await exec("/usr/bin/sips", ["-s", "format", "png", "-Z", "32", icon, "--out", png], { timeout: 3000 });
    return await readFile(png);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
