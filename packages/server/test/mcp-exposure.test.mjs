import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { startMcpHttp } from "./support/mcp.mjs";
import { connect } from "./support/peer.mjs";
import { fixtureModel, startProvider } from "./support/provider.mjs";

test("MCP connects in the background and exposes tools through CodeMode and discovery", { timeout: 20_000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), "pi-mcp-exposure-"));
  const agentDir = join(root, "agent");
  process.env.PI_CODING_AGENT_DIR = agentDir;
  process.env.PI_CODING_AGENT_SESSION_DIR = join(root, "sessions");
  const connection = Promise.withResolvers();
  const firstRequest = Promise.withResolvers();
  let peer;
  let server;
  let provider;
  let slow;
  let deferred;
  let slowConnections = 0;
  t.after(async () => {
    connection.resolve();
    await peer?.close();
    await server?.close();
    await provider?.close();
    await slow?.close();
    await deferred?.close();
    await rm(root, { recursive: true, force: true });
  });
  slow = await startMcpHttp({ beforeInitialize: () => {
    slowConnections++;
    return connection.promise;
  } });
  deferred = await startMcpHttp();
  const codeTool = "mcp__slow__echo";
  const deferredTool = "mcp__discover__echo";
  provider = await startProvider(agentDir, (text, body) => {
    const names = body.tools.map(({ function: tool }) => tool.name);
    if (text === "Call the connecting server" && body.messages.at(-1)?.role === "user") {
      firstRequest.resolve(names);
      return {
        id: "call-slow",
        name: "codemode",
        args: { code: `text(await tools.${codeTool}({ text: "after connection" }));` },
      };
    }
    if (text === "Discover an echo tool") {
      if (body.messages.at(-1)?.role === "user") {
        return { id: "search", name: "tool_search", args: { query: deferredTool } };
      }
      if (names.includes(deferredTool) && !body.messages.some(({ tool_call_id }) => tool_call_id === "echo")) {
        return { id: "echo", name: deferredTool, args: { text: "after discovery" }, afterTool: true };
      }
    }
  });
  const { startServer } = await import("../dist/server.js");
  const token = "mcp-fixture";
  server = await startServer({ port: 0, databasePath: join(root, "workspace.sqlite"), dev: { token, origin: "http://localhost:5173" } });
  peer = await connect(server.url);
  async function call(method, params) {
    const response = await peer.request(method, params);
    assert.ok("result" in response, JSON.stringify(response));
    return response.result;
  }
  async function send(text) {
    const { id: threadId } = await call("threads.create", { projectId: null });
    const offset = peer.frames.length;
    const { assistantMessage } = await call("chat.send", { threadId, text, model: fixtureModel });
    return { offset, id: assistantMessage.id };
  }
  function finish({ id, offset }) {
    return peer.waitFrame(({ method, params }) => method === "chat.finished" && params.message.id === id, offset);
  }
  await call("system.initialize", { token });
  const context = { projectId: null, scope: "user" };
  await call("mcp.add", { ...context, name: "slow", exposure: "codemode", connection: { transport: "http", url: slow.url } });
  await call("mcp.add", { ...context, name: "discover", exposure: "deferred", connection: { transport: "http", url: deferred.url } });

  const pending = await send("Call the connecting server");
  const names = await firstRequest.promise;
  assert.ok(names.includes("codemode"));
  assert.ok(names.includes("tool_search"));
  assert.ok(!names.includes(codeTool) && !names.includes(deferredTool));
  connection.resolve();
  const scripted = (await finish(pending)).params.message;
  assert.ok(scripted.tools?.some(({ name, output }) => name === "codemode" && output?.includes("after connection")));
  assert.equal(slowConnections, 1);

  await call("settings.update", { codeModeEnabled: false });
  const beforeDiscovery = provider.requests.length;
  const searched = (await finish(await send("Discover an echo tool"))).params.message;
  assert.ok(searched.tools?.some(({ name, output }) => name === deferredTool && output?.includes("after discovery")));
  const discoveryRequests = provider.requests.slice(beforeDiscovery);
  const initialTools = discoveryRequests[0].tools.map(({ function: tool }) => tool.name);
  assert.ok(initialTools.includes("tool_search"));
  assert.ok(!initialTools.includes("codemode") && !initialTools.includes(deferredTool));
  assert.ok(discoveryRequests.every(({ tools }) => !tools.some(({ function: tool }) => tool.name === codeTool)));

  const { servers } = await call("mcp.list", { projectId: null });
  assert.deepEqual(servers.map(({ name, exposure, status }) => [name, exposure, status]).sort(), [
    ["discover", "deferred", "ready"],
    ["slow", "codemode", "codemodeDisabled"],
  ]);
  assert.equal(slowConnections, 1);
});
