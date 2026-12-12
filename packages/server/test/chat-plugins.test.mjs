import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { browserToolNames } from "@pi-desktop/protocol";
import { connect } from "./support/peer.mjs";
import { fixtureModel, startProvider } from "./support/provider.mjs";

test("plugin switches are independent and browser access remains local", { timeout: 30_000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), "pi-chat-plugins-"));
  const agentDir = join(root, "agent");
  process.env.PI_CODING_AGENT_DIR = agentDir;
  process.env.PI_CODING_AGENT_SESSION_DIR = join(root, "sessions");
  let provider;
  let server;
  let desktop;
  let web;
  t.after(async () => {
    await desktop?.close();
    await web?.close();
    await server?.close();
    await provider?.close();
    await rm(root, { recursive: true, force: true });
  });

  const calls = [];
  provider = await startProvider(agentDir, (text) => {
    if (text === "direct browser") {
      return { id: "direct", name: "browser_create_workspace", args: { name: " Local " } };
    }
    if (text === "both enabled") {
      return { id: "combined", name: "codemode", args: { code: "text(await listTaskSpaces());" } };
    }
  });
  const { startServer } = await import("../dist/server.js");
  const token = "workspace-fixture";
  const nativeFolderToken = "desktop-fixture";
  server = await startServer({
    port: 0,
    databasePath: join(root, "desktop.sqlite"),
    nativeFolderToken,
    dev: { token, origin: "http://localhost:5173" },
    hostActions: {
      browser: async (threadId, call) => {
        calls.push({ threadId, call });
        return { content: [{ type: "text", text: "[]" }] };
      },
    },
  });
  desktop = await connect(server.url);
  web = await connect(server.url);

  async function call(peer, method, params) {
    const response = await peer.request(method, params);
    assert.ok("result" in response, JSON.stringify(response));
    return response.result;
  }

  async function run(peer, text) {
    const { id: threadId } = await call(peer, "threads.create", { projectId: null });
    const offset = peer.frames.length;
    const requestIndex = provider.requests.length;
    const { assistantMessage } = await call(peer, "chat.send", { threadId, text, model: fixtureModel });
    const finished = await peer.waitFrame(
      ({ method, params }) => method === "chat.finished" && params.message.id === assistantMessage.id,
      offset,
    );
    assert.equal(finished.params.message.status, "done");
    const tools = provider.requests[requestIndex].tools.map((tool) => tool.function);
    return {
      threadId,
      browserTools: tools.filter(({ name }) => name.startsWith("browser_")).map(({ name }) => name),
      codeMode: tools.find(({ name }) => name === "codemode"),
    };
  }

  assert.deepEqual(await call(desktop, "system.initialize", { token, nativeFolderToken }), {
    nativeFolders: true,
  });
  assert.deepEqual(await call(web, "system.initialize", { token }), { nativeFolders: false });

  const combined = await run(desktop, "both enabled");
  assert.deepEqual(combined.browserTools, []);
  assert.match(combined.codeMode?.description, /taskSpace/);
  assert.doesNotMatch(combined.codeMode.description, /browser_dispatch/);
  assert.deepEqual(calls, [
    { threadId: combined.threadId, call: { name: "browser_list_spaces", args: {} } },
  ]);

  const ordinary = await run(web, "web with both enabled");
  assert.deepEqual(ordinary.browserTools, []);
  assert.ok(ordinary.codeMode);
  assert.doesNotMatch(ordinary.codeMode.description, /taskSpace|browser_dispatch/);

  await call(desktop, "settings.update", { browserAutomationEnabled: false });
  const codeOnly = await run(desktop, "only CodeMode");
  assert.deepEqual(codeOnly.browserTools, []);
  assert.deepEqual(codeOnly.codeMode, ordinary.codeMode);

  await call(desktop, "settings.update", { codeModeEnabled: false });
  const neither = await run(desktop, "both disabled");
  assert.deepEqual(neither.browserTools, []);
  assert.equal(neither.codeMode, undefined);
  assert.equal(calls.length, 1);

  await call(desktop, "settings.update", { browserAutomationEnabled: true });
  const direct = await run(desktop, "direct browser");
  assert.deepEqual(direct.browserTools.sort(), [...browserToolNames].sort());
  assert.equal(direct.codeMode, undefined);
  assert.deepEqual(calls.slice(1), [
    { threadId: direct.threadId, call: { name: "browser_create_workspace", args: { name: "Local" } } },
  ]);
});
