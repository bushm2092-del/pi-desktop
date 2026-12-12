import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { bundleIconPng } from "../dist/applications/bundle-icon.js";
import { findDesktopIcon } from "../dist/applications/desktop-icon.js";

test(
  "macOS extracts distinct artwork for Finder and Terminal",
  { skip: process.platform !== "darwin" },
  async () => {
    const results = await Promise.all([
      bundleIconPng("/System/Library/CoreServices/Finder.app"),
      bundleIconPng("/System/Applications/Utilities/Terminal.app"),
    ]);
    for (const result of results) {
      assert.ok(result);
      assert.equal(result.toString("hex", 0, 8), "89504e470d0a1a0a");
    }
    assert.notDeepEqual(results[0], results[1]);
  },
);

test("Linux reads the installed application's Icon key and selects its theme image", async (context) => {
  const root = await mkdtemp(join(tmpdir(), "pi-app-icon-test-"));
  context.after(() => rm(root, { recursive: true, force: true }));
  const applicationRoot = join(root, "applications");
  const iconRoot = join(root, "icons", "hicolor", "32x32", "apps");
  await Promise.all([mkdir(applicationRoot), mkdir(iconRoot, { recursive: true })]);
  await Promise.all([
    writeFile(
      join(applicationRoot, "code.desktop"),
      "[Desktop Entry]\nName=VS Code\nIcon=code-branded\n[Desktop Action New]\nIcon=generic\n",
    ),
    writeFile(join(iconRoot, "code-branded.png"), "png fixture"),
  ]);
  const env = { XDG_DATA_HOME: root, XDG_DATA_DIRS: "." };
  assert.equal(await findDesktopIcon(["code"], env, root), join(iconRoot, "code-branded.png"));
  assert.equal(await findDesktopIcon(["missing"], env, root), undefined);
});
