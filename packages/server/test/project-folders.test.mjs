import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { BusinessErrorCode, JsonRpcErrorCode } from "@pi-desktop/protocol";
import { startServer } from "../dist/server.js";
import { connect } from "./support/peer.mjs";

test("project folder RPCs authenticate, restrict browsing and revalidate selected folders", async (t) => {
  const home = await realpath(await mkdtemp(join(tmpdir(), "pi-folders-")));
  const root = join(home, "Projects");
  const project = join(root, "My Project");
  const unreadable = join(root, "Unreadable");
  const outside = join(home, "Outside");
  for (const path of [outside, project, unreadable, join(root, ".hidden"), join(root, "Secrets")]) {
    await mkdir(path, { recursive: true });
  }
  await chmod(unreadable, 0o000);
  await symlink(outside, join(root, "Outside link"), "junction");
  await symlink(project, join(root, "Inside link"), "junction");
  await writeFile(join(root, "not-a-directory.txt"), "fixture");
  const token = "workspace-token";
  const nativeFolderToken = "fixture-native-folder-capability";
  let nativeRequests = 0;
  const server = await startServer({
    port: 0,
    databasePath: join(home, "workspace.sqlite"),
    projectBrowseRoots: [root, join(root, ".hidden"), join(root, "Outside link")],
    dev: { origin: "http://localhost:5173", token },
    nativeFolderToken,
    hostActions: { pickFolder: async () => (nativeRequests++ ? project : null) },
  });
  t.after(async () => {
    await server.close();
    await chmod(unreadable, 0o700);
    await rm(home, { recursive: true, force: true });
  });
  const peer = await connect(server.url);
  const folder = { root: 0, segments: ["My Project"] };
  assert.equal((await peer.request("folders.roots")).error.code, BusinessErrorCode.Unauthorized);
  assert.equal((await peer.request("folders.list", folder)).error.code, BusinessErrorCode.Unauthorized);
  assert.deepEqual((await peer.request("system.initialize", { token })).result, { nativeFolders: false });
  assert.equal((await peer.request("folders.pick")).error.code, BusinessErrorCode.Unavailable);
  assert.equal(nativeRequests, 0);

  assert.deepEqual((await peer.request("folders.roots")).result, [{ root: 0, name: "Projects", path: root }]);
  assert.deepEqual((await peer.request("folders.list", { root: 0, segments: [] })).result, {
    path: root,
    directories: ["My Project", "Unreadable"],
  });
  assert.deepEqual((await peer.request("folders.list", folder)).result, { path: project, directories: [] });
  for (const segments of [[".."], [".hidden"], [outside], ["a\\.."]]) {
    assert.equal(
      (await peer.request("folders.list", { root: 0, segments })).error.code,
      JsonRpcErrorCode.InvalidParams,
    );
  }
  for (const segments of [["Outside link"], ["Inside link"], ["Secrets"], ["not-a-directory.txt"]]) {
    assert.equal(
      (await peer.request("folders.list", { root: 0, segments })).error.code,
      BusinessErrorCode.NotFound,
    );
  }
  assert.equal(
    (await peer.request("folders.list", { root: 42, segments: [] })).error.code,
    BusinessErrorCode.NotFound,
  );
  if (process.platform !== "win32" && process.getuid?.() !== 0) {
    const { error } = await peer.request("folders.list", { root: 0, segments: ["Unreadable"] });
    assert.equal(error.data.issue, "directoryUnreadable");
  }
  assert.equal(
    (await peer.request("projects.create", { name: "Outside", path: outside, folder })).error.code,
    BusinessErrorCode.NotFound,
  );
  const { result } = await peer.request("projects.create", { name: "My Project", path: project, folder });
  assert.equal(result.path, project);
  assert.equal(
    (await peer.request("projects.create", { name: "Legacy", path: outside })).result.path,
    outside,
  );

  const desktop = await connect(server.url);
  assert.deepEqual((await desktop.request("system.initialize", { token, nativeFolderToken })).result, {
    nativeFolders: true,
  });
  assert.deepEqual((await desktop.request("folders.pick")).result, { path: null });
  assert.deepEqual((await desktop.request("folders.pick")).result, { path: project });
});
