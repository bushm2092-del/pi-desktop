import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { connect } from "./support/peer.mjs";
import { startServer } from "../dist/server.js";

test("the file panel lists, searches, previews and edits its session workspace", async (t) => {
  const tmp = await realpath(await mkdtemp(join(tmpdir(), "pi-files-")));
  const cwd = join(tmp, "workspace");
  const sessionRoot = join(tmp, "conversations");
  const web = join(tmp, "web");
  const token = "fixture-local-token";
  const nativeFolderToken = "fixture-native-folders";
  const revealed = [];
  const opened = [];
  let saveDestination;
  const apps = [
    { id: "finder", kind: "file-manager", name: "Finder" },
    { id: "vscode", kind: "editor", name: "VS Code" },
  ];
  await Promise.all([
    mkdir(join(cwd, "notes"), { recursive: true }),
    mkdir(join(cwd, ".hidden"), { recursive: true }),
    mkdir(web),
  ]);
  const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR2kAAAAASUVORK5CYII=";
  await Promise.all([
    writeFile(join(web, "index.html"), "<!doctype html><html><head></head></html>"),
    writeFile(join(cwd, "notes", "plan.md"), "A work plan"),
    writeFile(join(cwd, "notes", "picture.png"), Buffer.from(png, "base64")),
    writeFile(join(cwd, ".hidden", "plan.md"), "A hidden file"),
    writeFile(join(tmp, "outside-plan.md"), "Outside workspace"),
  ]);
  await symlink(join(tmp, "outside-plan.md"), join(cwd, "linked-plan.md"));
  const server = await startServer({
    port: 0,
    databasePath: join(tmp, "desktop.sqlite"),
    conversationWorkspaceRoot: sessionRoot,
    personalDirectory: tmp,
    webRoot: web,
    dev: { token, origin: "http://127.0.0.1:5257" },
    nativeFolderToken,
    hostActions: {
      reveal: async (path) => revealed.push(path),
      listOpenApplications: async () => apps,
      openInApplication: async (path, app, location) => opened.push({ path, app, location }),
      saveFile: async (filename) => {
        assert.equal(filename, "picture.png");
        return saveDestination;
      },
    },
  });
  t.after(async () => {
    await server.close();
    await rm(tmp, { recursive: true, force: true });
  });
  const peer = await connect(server.url);
  t.after(() => peer.close());
  async function call(method, params) {
    const response = await peer.request(method, params);
    assert.ok("result" in response, JSON.stringify(response));
    return response.result;
  }
  assert.equal((await peer.request("files.root", { projectId: null })).error.code, -32004);
  await call("system.initialize", { token });
  assert.equal(
    (await peer.request("files.root", { projectId: null })).error.data.issue,
    "projectContextMissing",
  );
  const project = await call("projects.create", { path: cwd, name: "Workspace fixture" });
  const { id: threadId } = await call("threads.create", { projectId: project.id });
  const scope = { projectId: project.id, threadId };
  assert.deepEqual(await call("files.root", scope), { path: cwd });
  assert.deepEqual(
    (await call("files.search", { ...scope, query: "PLAN" })).entries.map(({ relativePath }) => relativePath),
    ["notes/plan.md"],
  );
  assert.equal(
    (await call("files.search", { ...scope, query: "plan", includeHidden: true })).entries.length,
    2,
  );
  assert.equal(
    (await call("files.search", { ...scope, query: "notes/picture" })).entries[0].path,
    join(cwd, "notes", "picture.png"),
  );
  assert.deepEqual(await call("files.read", { ...scope, path: "notes/picture.png" }), {
    image: "image/png",
    content: png,
    truncated: false,
  });
  assert.equal(
    (await peer.request("files.read", { ...scope, path: "linked-plan.md" })).error.data.issue,
    "fileOutsideProject",
  );
  const deck = Buffer.alloc(450 * 1024, 0xa5);
  const deckPath = join(cwd, "notes", "preview.pptx");
  await writeFile(deckPath, deck);
  await symlink(join(tmp, "outside-plan.md"), join(cwd, "linked.pptx"));
  const deckParams = { ...scope, path: "notes/preview.pptx" };
  const first = await call("files.readPresentation", { ...deckParams, offset: 0 });
  const head = Buffer.from(first.content, "base64");
  const second = await call("files.readPresentation", { ...deckParams, offset: head.length, revision: first.revision });
  assert.equal(first.size, deck.length);
  assert.deepEqual(Buffer.concat([head, Buffer.from(second.content, "base64")]), deck);
  assert.equal(
    (await peer.request("files.readPresentation", { ...deckParams, path: "linked.pptx", offset: 0 })).error.data.issue,
    "fileOutsideProject",
  );
  await writeFile(deckPath, Buffer.concat([deck, Buffer.of(0)]));
  assert.equal(
    (await peer.request("files.readPresentation", { ...deckParams, offset: head.length, revision: first.revision })).error.data.issue,
    "fileChanged",
  );
  const filePath = "notes/plan.md";
  const plan = await call("files.read", { ...scope, path: filePath });
  assert.match(plan.revision, /^[a-f0-9]{64}$/);
  const update = { ...scope, path: filePath, revision: plan.revision, content: "# Updated plan\r\n" };
  const saved = await call("files.write", update);
  assert.notEqual(saved.revision, plan.revision);
  assert.deepEqual(await call("files.write", update), saved);
  assert.equal(await readFile(join(cwd, filePath), "utf8"), update.content);

  const anotherEditor = "Edited outside the app";
  await writeFile(join(cwd, filePath), anotherEditor);
  const stale = await peer.request("files.write", { ...update, revision: saved.revision, content: "Stale edit" });
  assert.equal(stale.error.data.issue, "fileChanged");
  assert.equal(await readFile(join(cwd, filePath), "utf8"), anotherEditor);
  assert.equal(
    (await peer.request("files.write", { ...update, path: "linked-plan.md" })).error.data.issue,
    "fileOutsideProject",
  );
  assert.equal(
    (await peer.request("files.write", { ...update, path: "notes/picture.png" })).error.data.issue,
    "fileEditUnsupported",
  );
  const latest = await call("files.read", { ...scope, path: filePath });
  const contenders = await Promise.all(["First save", "Second save"].map((content) =>
    peer.request("files.write", { ...update, content, revision: latest.revision }),
  ));
  assert.equal(contenders.filter((result) => "result" in result).length, 1);
  assert.equal(contenders.find((result) => "error" in result)?.error.data.issue, "fileChanged");
  assert.equal(
    (await peer.request("files.reveal", { ...scope, path: "notes" })).error.data.issue,
    "desktopWindowRequired",
  );
  assert.equal(
    (await peer.request("files.openTargets")).error.data.issue,
    "desktopWindowRequired",
  );
  assert.equal(
    (await peer.request("files.openIn", { ...scope, path: "notes", app: "vscode" })).error.data.issue,
    "desktopWindowRequired",
  );
  const picture = { ...scope, path: "notes/picture.png" };
  assert.deepEqual(await call("files.resolve", picture), { path: join(cwd, picture.path) });
  assert.equal(
    (await peer.request("files.resolve", { ...scope, path: "linked-plan.md" })).error.data.issue,
    "fileOutsideProject",
  );
  assert.equal((await peer.request("files.saveAs", picture)).error.data.issue, "desktopWindowRequired");
  await call("system.initialize", { token, nativeFolderToken });
  assert.equal(
    (await peer.request("files.reveal", { ...scope, path: "linked-plan.md" })).error.data.issue,
    "fileOutsideProject",
  );
  await call("files.reveal", { ...scope, path: "notes" });
  assert.deepEqual(revealed, [join(cwd, "notes")]);
  assert.deepEqual(await call("files.openTargets", {}), { apps, preferred: null });
  const location = { line: 4, column: 2 };
  const open = { ...scope, path: filePath, app: "vscode", location };
  assert.equal((await peer.request("files.openIn", { ...open, app: "custom-command" })).error.code, -32602);
  assert.equal((await peer.request("files.openIn", { ...open, location: { line: 0 } })).error.code, -32602);
  assert.equal(
    (await peer.request("files.openIn", { ...open, path: "linked-plan.md" })).error.data.issue,
    "fileOutsideProject",
  );
  await call("files.openIn", open);
  assert.deepEqual(opened, [{ path: join(cwd, filePath), app: "vscode", location }]);
  assert.deepEqual(await call("files.openTargets", {}), { apps, preferred: "vscode" });
  assert.deepEqual(await call("files.saveAs", picture), { canceled: true });
  saveDestination = join(tmp, "picture-copy.png");
  assert.deepEqual(await call("files.saveAs", picture), { canceled: false });
  assert.deepEqual(await readFile(saveDestination), Buffer.from(png, "base64"));
  assert.equal(
    (await peer.request("files.saveAs", { ...scope, path: "linked-plan.md" })).error.data.issue,
    "fileOutsideProject",
  );
  const personal = await call("threads.create", { projectId: null });
  const { path } = await call("files.root", { projectId: null, threadId: personal.id });
  assert.equal(dirname(path), sessionRoot);
  assert.deepEqual(await call("files.list", { projectId: null, threadId: personal.id, path: "" }), []);
});
