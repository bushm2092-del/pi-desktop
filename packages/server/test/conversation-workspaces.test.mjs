import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { formatPromptFileReferences, parsePromptReferenceText } from "@pi-desktop/protocol";
import { connect } from "./support/peer.mjs";
import { fixtureModel, startProvider } from "./support/provider.mjs";

test("prompt references are detected in messages, stored titles, and inline text", () => {
  const paths = ["src/assets/hero.png", 'reference  folder/screenshot "draft".png'];
  const footer = formatPromptFileReferences(paths);
  const expandedSkill = [
    '<skill name="ego-browser" location="/workspace/skills/ego-browser/SKILL.md">',
    "References are relative to /workspace/skills/ego-browser.",
    "Open a browser.",
    "</skill>",
  ].join("\n");
  const parsed = parsePromptReferenceText(`/skill:ego-browser${footer}`);
  assert.deepEqual(parsePromptReferenceText(`/skill:ego-browser${footer.replaceAll("\n", " ")}`), parsed);
  assert.deepEqual(parsePromptReferenceText(expandedSkill + footer), parsed);
  assert.deepEqual(parsePromptReferenceText(parsed.text), parsed);
  assert.deepEqual(
    parsed.mentions.map(({ kind, target }) => ({ kind, target })),
    [{ kind: "skill", target: "ego-browser" }, ...paths.map((target) => ({ kind: "file", target }))],
  );
  const malformed = '/skill:ego-browser 引用的文件 - "unfinished';
  assert.equal(parsePromptReferenceText(malformed).text, malformed);
});

test(
  "personal chats and their terminals use the configured workspace on the host",
  { timeout: 30_000 },
  async (t) => {
    const directory = await realpath(await mkdtemp(join(tmpdir(), "pi-desktop-chat-workspaces-")));
    const path = join(directory, "config.json");
    const databasePath = join(directory, "workspace.sqlite");
    const personalDirectory = join(directory, "legacy");
    const agentDirectory = join(directory, "pi");
    const projectPath = join(directory, "project");
    let provider;
    let server;
    let peer;
    t.after(async () => {
      await peer?.close();
      await server?.close();
      await provider?.close();
      await rm(directory, { recursive: true, force: true });
    });
    process.env.PI_DESKTOP_CONFIG = path;
    process.env.PI_DESKTOP_DB = databasePath;
    process.env.PI_CODING_AGENT_DIR = agentDirectory;
    process.env.PI_CODING_AGENT_SESSION_DIR = join(directory, "sessions");
    await Promise.all([mkdir(personalDirectory), mkdir(projectPath)]);
    const { loadServerConfig } = await import("../dist/config.js");
    const { startServer } = await import("../dist/server.js");
    const { openDatabase, SqliteSessions } = await import("@pi-desktop/storage");

    await writeFile(path, "{}");
    assert.deepEqual(await loadServerConfig(directory), {
      databasePath,
      conversationWorkspaceRoot: join(directory, ".pi", "workspaces"),
    });
    await writeFile(path, JSON.stringify({ conversationWorkspaceRoot: "relative/path" }));
    await assert.rejects(loadServerConfig(directory), /conversationWorkspaceRoot/);
    await writeFile(path, "{");
    await assert.rejects(loadServerConfig(directory), /config\.json/);

    const legacy = {
      id: "old-chat",
      projectId: null,
      cwd: personalDirectory,
      title: "Legacy chat",
      sessionFile: null,
      archived: false,
      pinned: false,
      updatedAt: Date.now(),
    };
    const db = openDatabase(databasePath);
    try {
      new SqliteSessions(db).insertThread(legacy);
    } finally {
      db.close();
    }

    provider = await startProvider(agentDirectory);
    const token = "isolated-conversation-test";
    async function call(method, params) {
      const response = await peer.request(method, params);
      assert.ok("result" in response, JSON.stringify(response));
      return response.result;
    }
    async function authenticate() {
      peer = await connect(server.url);
      await call("system.initialize", { token });
    }
    async function restart(root) {
      await peer?.close();
      await server?.close();
      await writeFile(path, JSON.stringify({ conversationWorkspaceRoot: root }));
      server = await startServer({
        ...(await loadServerConfig(directory)),
        port: 0,
        personalDirectory,
        dev: { token, origin: "http://127.0.0.1:5257" },
      });
      await authenticate();
    }
    async function checkTerminal(params, cwd) {
      const { terminalId, cwd: reported } = await call("terminal.open", params);
      assert.equal(reported, cwd);
      try {
        await call("terminal.input", { terminalId, data: "printf 'pi-cwd=<%s>\\n' \"$PWD\"\r" });
        await peer.waitFrame(
          (frame) =>
            frame.method === "terminal.output" &&
            frame.params.terminalId === terminalId &&
            frame.params.data.includes(`pi-cwd=<${cwd}>`),
        );
      } finally {
        await call("terminal.close", { terminalId });
      }
    }
    const root = join(directory, "personal workspaces");
    await restart(root);
    const project = await call("projects.create", { name: "Project", path: projectPath });
    const [first, second, inProject] = await Promise.all([
      call("threads.create", { projectId: null }),
      call("threads.create", { projectId: null }),
      call("threads.create", { projectId: project.id }),
    ]);
    assert.notEqual(first.id, second.id);
    const firstPath = join(root, first.id);
    const secondPath = join(root, second.id);
    await mkdir(join(firstPath, "reference folder"));
    await writeFile(join(firstPath, "tool-fixture.txt"), "only-first-chat");
    await writeFile(join(secondPath, "tool-fixture.txt"), "only-second-chat");
    await checkTerminal({ threadId: first.id, projectId: project.id, cwd: secondPath }, firstPath);
    await checkTerminal({ threadId: second.id }, secondPath);
    await checkTerminal({ threadId: inProject.id, cwd: secondPath }, projectPath);
    await checkTerminal({ threadId: legacy.id }, personalDirectory);
    await checkTerminal({ projectId: project.id }, projectPath);
    await checkTerminal({ cwd: secondPath }, secondPath);
    const denied = await peer.request("terminal.open", { threadId: "missing", cwd: firstPath });
    assert.equal(denied.error.data.issue, "threadNotFound");
    const anonymous = await connect(server.url);
    try {
      assert.equal((await anonymous.request("terminal.open", { threadId: first.id })).error.code, -32004);
    } finally {
      await anonymous.close();
    }

    for (const [thread, marker] of [
      [first, "only-first-chat"],
      [second, "only-second-chat"],
    ]) {
      const offset = peer.frames.length;
      await call("chat.send", { threadId: thread.id, text: "Read the fixture file", model: fixtureModel });
      const finished = await peer.waitFrame(({ method }) => method === "chat.finished", offset);
      assert.equal(finished.params.message.status, "done");
      assert.ok(JSON.stringify(provider.requests.at(-1).messages).includes(marker));
    }

    await mkdir(join(projectPath, "src", "assets"), { recursive: true });
    await writeFile(join(projectPath, "src", "assets", "hero.png"), "");
    const titleOffset = peer.frames.length;
    await call("chat.send", {
      threadId: inProject.id,
      text: "/skill:ego-browser",
      model: fixtureModel,
      references: ["src/assets/hero.png"],
    });
    assert.equal(
      (await call("threads.list")).find(({ id }) => id === inProject.id).title,
      "/skill:ego-browser @src/assets/hero.png",
    );
    await peer.waitFrame(({ method }) => method === "chat.finished", titleOffset);

    const referenceOffset = peer.frames.length;
    await call("chat.send", {
      threadId: first.id,
      text: "Inspect this path",
      model: fixtureModel,
      references: ["tool-fixture.txt", "reference folder/"],
    });
    await peer.waitFrame(({ method }) => method === "chat.finished", referenceOffset);
    assert.match(provider.requests.at(-1).text, /引用的文件\n- "tool-fixture\.txt"\n- "reference folder\/"/);
    const inline = '@"reference folder/" /skill:unknown @tool-fixture.txt';
    const inlineOffset = peer.frames.length;
    const accepted = await call("chat.send", { threadId: first.id, text: inline, model: fixtureModel });
    assert.equal(accepted.userMessage.content, inline);
    await peer.waitFrame(({ method }) => method === "chat.finished", inlineOffset);
    assert.equal(provider.requests.at(-1).text, '"reference folder/" /skill:unknown "tool-fixture.txt"');
    assert.equal((await call("threads.messages", { threadId: first.id })).at(-2).content, inline);

    const outside = await peer.request("chat.send", {
      threadId: first.id,
      text: "Inspect this path",
      model: fixtureModel,
      references: [join(secondPath, "tool-fixture.txt")],
    });
    assert.equal(outside.error.data.issue, "fileOutsideProject");

    const firstMessage = (await call("threads.messages", { threadId: first.id }))[0];
    const branch = await call("threads.fork", { threadId: first.id, entryId: firstMessage.entryId });
    await checkTerminal({ threadId: branch.id }, firstPath);
    await call("threads.update", { id: first.id, title: "Renamed" });
    await call("threads.move", { threadId: first.id, projectId: project.id });
    await checkTerminal({ threadId: first.id }, firstPath);
    await call("threads.move", { threadId: first.id, projectId: null });

    await peer.close();
    await authenticate();
    await checkTerminal({ threadId: first.id }, firstPath);
    const nextRoot = join(directory, "new workspaces");
    await restart(nextRoot);
    assert.equal((await call("threads.list")).find(({ id }) => id === first.id).title, "Renamed");
    await checkTerminal({ threadId: first.id }, firstPath);
    await checkTerminal({ threadId: legacy.id }, personalDirectory);
    const third = await call("threads.create", { projectId: null });
    await checkTerminal({ threadId: third.id }, join(nextRoot, third.id));

    await call("threads.update", { id: first.id, archived: true });
    await call("threads.delete", { id: first.id });
    assert.equal(await readFile(join(firstPath, "tool-fixture.txt"), "utf8"), "only-first-chat");
    assert.ok(!(await call("threads.list")).some(({ id }) => id === first.id));

    const occupied = join(directory, "regular-file");
    await writeFile(occupied, "");
    await restart(occupied);
    const before = await call("threads.list");
    const rejected = await peer.request("threads.create", { projectId: null });
    assert.equal(rejected.error.data.issue, "conversationWorkspaceUnavailable");
    assert.deepEqual(await call("threads.list"), before);
    const anotherProjectChat = await call("threads.create", { projectId: project.id });
    await checkTerminal({ threadId: anotherProjectChat.id }, projectPath);
  },
);
