import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { connect } from "./support/peer.mjs";
import { fixtureModel, startProvider } from "./support/provider.mjs";

test(
  "Pi extensions survive turns, cancellation and reconnect and respect project trust",
  { timeout: 30000 },
  async (t) => {
    const root = await realpath(await mkdtemp(join(tmpdir(), "pi-extension-")));
    const agent = join(root, "agent");
    process.env.PI_CODING_AGENT_DIR = agent;
    process.env.PI_CODING_AGENT_SESSION_DIR = join(root, "sessions");
    const log = join(root, "events");
    await writeFile(log, "");
    const events = async () => (await readFile(log, "utf8")).split("\n").filter(Boolean);
    const project = join(root, "project");
    await mkdir(join(agent, "extensions"), { recursive: true });
    await mkdir(join(project, ".pi", "extensions"), { recursive: true });
    await writeFile(
      join(project, ".pi", "extensions", "project.js"),
      `
    import { appendFileSync } from "node:fs";
    export default function (pi) {
      pi.on("session_start", () => { appendFileSync(${JSON.stringify(log)}, "trusted\\n"); });
    }
  `,
    );
    await writeFile(
      join(agent, "extensions", "tracker.ts"),
      `
    import { appendFileSync } from "node:fs";
    export default function (pi) {
      const log = (line: string) => appendFileSync(${JSON.stringify(log)}, line + "\\n");
      let turns = 0;
      log("factory");
      pi.on("session_start", event => log("start:" + event.reason));
      pi.on("before_agent_start", () => { log("turn:" + ++turns); });
      pi.on("session_shutdown", event => log("stop:" + event.reason));
      pi.on("session_before_tree", () => { log("before-tree"); return { cancel: true }; });
      pi.registerProvider("extension-fixture", {
        baseUrl: "http://127.0.0.1:1/v1", apiKey:"fixture", api:"openai-completions",
        models:[{id:"extension-model",name:"Extension model",input:["text"],reasoning:false,
          cost:{input:0,output:0,cacheRead:0,cacheWrite:0},contextWindow:8192,maxTokens:1024}]
      });
      pi.registerShortcut("ctrl+alt+j", {handler: ctx => log("shortcut:" + ctx.mode)});
      pi.registerCommand("report", {handler: async () => {
        pi.sendMessage({customType:"report",content:"Visible note",display:true});
        pi.sendMessage({customType:"secret",content:"Hidden note",display:false});
      }});
      pi.registerCommand("lookup", {
        getArgumentCompletions: async prefix => [{label:"Visible", value:prefix+"-raw"}],
        handler: async args => {pi.setSessionName(args);}
      });
      let veto = false;
      pi.on("session_before_switch", event => { log("before:" + event.reason); return {cancel: veto}; });
      pi.on("session_before_fork", event => { log("fork:" + event.position); return {cancel: veto}; });
      pi.registerCommand("split", { handler: async (args, ctx) => {
        veto = args.startsWith("cancel");
        const result = await ctx.fork(args.split(" ").at(-1), { position: "before" });
        log("split:" + result.cancelled);
      }});
      pi.registerCommand("fresh", { handler: async (args, ctx) => {
        veto = args === "cancel";
        const parentSession = ctx.sessionManager.getSessionFile();
        const result = await ctx.newSession({parentSession,
          setup: async manager => {manager.appendSessionInfo("Plugin chat");},
          withSession: async target => {
            log("parent:" + (target.sessionManager.getHeader().parentSession === parentSession));
            await target.sendUserMessage("hello from plugin");
          }
        });
        log("fresh:" + result.cancelled);
      }});
      pi.registerCommand("back", { handler: async (_, ctx) => {
        await ctx.switchSession(ctx.sessionManager.getHeader().parentSession);
      }});
      pi.registerCommand("restart", { handler: async (_, ctx) => { await ctx.reload(); } });
      pi.registerCommand("quit", { handler: async (_, ctx) => { ctx.shutdown(); } });
      pi.registerCommand("pick", {
        description: "Pick a value",
        handler: async (args, ctx) => {
          ctx.ui.setStatus("tracker", "ready");
          const answer = await ctx.ui.select("Continue", ["Yes", "No"], {timeout: args === "timeout" ? 50 : 5000});
          log("answer:" + answer);
        }
      });
      pi.registerTool({
        name: "track_turns", label: "Turns", description: "Report turn count",
        parameters: { type: "object", properties: {} },
        execute: async () => ({ content: [{ type: "text", text: String(turns) }], details: {} })
      });
    }
  `,
    );
    const provider = await startProvider(agent);
    const { startServer } = await import("../dist/server.js");
    const token = "extension-test";
    const server = await startServer({
      port: 0,
      databasePath: join(root, "db"),
      dev: { token, origin: "http://localhost:5173" },
    });
    let peer = await connect(server.url);
    t.after(async () => {
      await peer.close();
      await server.close();
      await provider.close();
      await rm(root, { recursive: true, force: true });
    });
    async function call(method, params) {
      const response = await peer.request(method, params);
      assert.ok("result" in response, JSON.stringify(response));
      return response.result;
    }
    await call("system.initialize", { token });
    const { id: projectId } = await call("projects.create", { path: project, name: "Project" });
    const { id: threadId } = await call("threads.create", { projectId });
    const send = async (text, id = threadId) => {
      const offset = peer.frames.length;
      const { assistantMessage } = await call("chat.send", { threadId: id, text, model: fixtureModel });
      const frame = await peer.waitFrame(
        (f) => f.method === "chat.finished" && f.params.message.id === assistantMessage.id,
        offset,
      );
      assert.equal(frame.params.message.status, "done");
    };
    await call("composer.commands", { threadId, projectId });
    assert.deepEqual(await events(), []);
    await send("first");
    assert.deepEqual(await events(), ["factory", "start:startup", "turn:1"]);
    assert.ok(provider.requests.at(-1).tools.some((tool) => tool.function.name === "track_turns"));
    assert.ok((await call("models.list", { threadId })).some((model) => model.provider === "extension-fixture"));
    assert.ok(!(await call("models.list", {})).some((model) => model.provider === "extension-fixture"));
    await peer.close();
    peer = await connect(server.url);
    await call("system.initialize", { token });
    await call("threads.usage", { threadId });
    await send("second");
    assert.deepEqual(await events(), ["factory", "start:startup", "turn:1", "turn:2"]);
    const messages = await call("threads.messages", { threadId });
    await call("threads.navigate", { threadId, entryId: messages[0].entryId });
    assert.equal((await events()).at(-1), "before-tree");
    assert.deepEqual(await call("threads.messages", { threadId }), messages);
    const offset = peer.frames.length;
    await call("chat.send", { threadId, text: "keep streaming" });
    await peer.waitFrame((f) => f.method === "chat.delta", offset);
    assert.equal((await peer.request("threads.reload", { threadId })).error.data.issue, "runInProgress");
    await call("chat.stop", { threadId });
    await peer.waitFrame((f) => f.method === "chat.finished" && f.params.message.status === "stopped", offset);
    await send("after cancellation");
    assert.deepEqual((await events()).slice(-2), ["turn:3", "turn:4"]);
    await call("threads.reload", { threadId });
    await send("after reload");
    assert.deepEqual((await events()).slice(-4), ["stop:reload", "factory", "start:reload", "turn:1"]);
    const other = await call("threads.create", { projectId: null });
    await send("other", other.id);
    await send("same");
    assert.deepEqual((await events()).slice(-2), ["turn:1", "turn:2"]);
    await call("projects.trust", { projectId, trusted: true });
    await send("trusted");
    assert.equal((await events()).filter((e) => e === "trusted").length, 1);
    const commands = await call("composer.commands", { threadId, projectId });
    assert.ok(commands.some((command) => command.name === "pick"));
    const requests = provider.requests.length;
    const beforeCommand = peer.frames.length;
    await call("chat.send", { threadId, text: "/pick" });
    const state = async () => (await call("extensions.state", {})).find((row) => row.threadId === threadId);
    await peer.waitFrame((f) => f.method === "extensions.changed", beforeCommand);
    await peer.close();
    peer = await connect(server.url);
    await call("system.initialize", { token });
    const { pending, status } = await state();
    assert.deepEqual(status, ["ready"]);
    assert.deepEqual(pending.dialog.options, ["Yes", "No"]);
    const respond = (value) => call("extensions.respond", { threadId, id: pending.id, value });
    assert.equal((await respond("是")).accepted, false);
    assert.equal((await respond("Yes")).accepted, true);
    assert.equal((await respond("No")).accepted, false);
    await peer.waitFrame((f) => f.method === "chat.finished");
    assert.equal((await events()).at(-1), "answer:Yes");
    await send("/pick timeout");
    assert.equal((await events()).at(-1), "answer:undefined");
    assert.equal(provider.requests.length, requests);
    await send("/restart");
    assert.equal((await events()).filter((e) => e === "start:reload").length, 2);
    assert.equal((await events()).filter((e) => e === "trusted").length, 2);
    assert.deepEqual((await state()).status, []);
    await call("projects.trust", { projectId, trusted: false });
    assert.equal(await state(), undefined);
    assert.equal((await events()).at(-1), "stop:quit");
    await send("untrusted");
    assert.equal((await events()).filter((e) => e === "trusted").length, 2);
    const bindings = await call("extensions.bindings", { threadId });
    assert.deepEqual(bindings.shortcuts, ["ctrl+alt+j"]);
    assert.deepEqual(bindings.completions, ["lookup"]);
    assert.deepEqual(await call("extensions.complete", { threadId, name: "lookup", prefix: "test" }), [
      { label: "Visible", value: "test-raw" },
    ]);
    assert.deepEqual(await call("extensions.shortcut", { threadId, key: "ctrl+alt+j" }), { handled: true });
    assert.equal((await events()).at(-1), "shortcut:tui");
    await send("/lookup Renamed");
    assert.equal((await call("threads.list", {})).find((item) => item.id === threadId).title, "Renamed");
    await send("/report");
    const original = await call("threads.messages", { threadId });
    assert.deepEqual(
      original.filter((message) => message.role === "extension").map((message) => message.content),
      ["Visible note"],
    );
    const command = async (text, from) => {
      const index = peer.frames.length;
      await send(text, from);
      return peer.frames.slice(index).find((f) => f.method === "threads.replaced")?.params;
    };
    assert.equal(await command("/fresh cancel", threadId), undefined);
    assert.equal((await events()).at(-1), "fresh:true");
    assert.equal(await command("/split cancel " + original[0].entryId, threadId), undefined);
    assert.equal((await events()).at(-1), "split:true");
    assert.equal(await call("threads.clone", { threadId }), null);
    assert.equal(await call("threads.fork", { threadId, entryId: original[0].entryId }), null);
    assert.equal(await call("chat.regenerate", { threadId, entryId: original[0].entryId }), null);
    const fresh = await command("/fresh", threadId);
    assert.equal(fresh?.from, threadId, JSON.stringify((await events()).slice(-10)));
    assert.notEqual(fresh.threadId, threadId);
    assert.deepEqual((await events()).slice(-6), [
      "stop:new",
      "factory",
      "start:new",
      "parent:true",
      "turn:1",
      "fresh:false",
    ]);
    assert.equal((await call("threads.list", {})).find((row) => row.id === fresh.threadId).title, "Plugin chat");
    assert.equal((await call("threads.messages", { threadId: fresh.threadId }))[0].content, "hello from plugin");
    assert.deepEqual(await call("threads.messages", { threadId }), original);
    await send("still here", fresh.threadId);
    assert.equal((await events()).at(-1), "turn:2");
    assert.equal((await command("/back", fresh.threadId)).threadId, threadId);
    assert.deepEqual((await events()).slice(-4), ["before:resume", "stop:resume", "factory", "start:resume"]);
    const split = await command("/split " + original[0].entryId, threadId);
    assert.equal(split.draft, original[0].content);
    assert.deepEqual((await events()).slice(-5), ["fork:before", "stop:fork", "factory", "start:fork", "split:false"]);
    await send("forked", split.threadId);
    assert.equal((await call("threads.messages", { threadId: split.threadId }))[0].content, "forked");
    assert.deepEqual(await call("threads.messages", { threadId }), original);
    const beforeNew = peer.frames.length;
    assert.equal((await call("threads.replace", { threadId: split.threadId })).cancelled, false);
    const created = (await peer.waitFrame((f) => f.method === "threads.replaced", beforeNew)).params.threadId;
    await send("new via desktop", created);
    const beforeResume = peer.frames.length;
    assert.equal((await call("threads.replace", { threadId: created, targetId: threadId })).cancelled, false);
    assert.equal(
      (await peer.waitFrame((f) => f.method === "threads.replaced", beforeResume)).params.threadId,
      threadId,
    );
    assert.deepEqual(await call("threads.messages", { threadId }), original);
    await send("/quit");
    assert.equal(await state(), undefined);
    await writeFile(
      join(agent, "extensions", "startup.ts"),
      `
      export default function (pi) {
        pi.on("session_start", async (_, ctx) => { await ctx.ui.confirm("Confirm", "Ready?"); });
      }
    `,
    );
    const startup = peer.frames.length;
    const preparing = call("chat.send", { threadId, text: "stop before model" });
    await peer.waitFrame((f) => f.method === "extensions.changed", startup);
    const count = provider.requests.length;
    await call("chat.stop", { threadId });
    await preparing;
    await peer.waitFrame((f) => f.method === "chat.finished" && f.params.message.status === "stopped", startup);
    assert.equal(provider.requests.length, count);
    await send("again");
    await call("threads.delete", { id: threadId });
    assert.equal((await events()).at(-1), "stop:quit");
    await peer.close();
    await server.close();
    const all = await events();
    assert.equal(all.filter((e) => e.startsWith("stop:")).length, all.filter((e) => e === "factory").length);
  },
);
