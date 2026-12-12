import { readFileSync } from "node:fs";
import { findPackageJSON } from "node:module";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export async function runTui(args: string[]) {
  const manifestPath = findPackageJSON("@earendil-works/pi-coding-agent", import.meta.url);
  if (!manifestPath) throw new Error("找不到 Pi CLI");

  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as { bin?: { pi?: string } };
  if (!manifest.bin?.pi) throw new Error("Pi 的包声明缺少 CLI 入口");

  const entrypoint = resolve(dirname(manifestPath), manifest.bin.pi);
  // Pi's executable reads its entrypoint and arguments from process.argv.
  process.argv = [process.execPath, entrypoint, ...args];
  await import(pathToFileURL(entrypoint).href);
}
