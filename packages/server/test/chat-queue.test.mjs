import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { connect } from "./support/peer.mjs";
import { fixtureModel, startProvider } from "./support/provider.mjs";

test(
  "Pi steers before queued follow-ups and streams queued inputs into their own turns",
  { timeout: 30_000 },
  async (t) => {
    const directory = await mkdtemp(join(tmpdir(), "pi-desktop-chat-queue-"));
    const agentDir = join(directory, "agent");
    process.env.PI_CODING_AGENT_DIR = agentDir;
    process.env.PI_CODING_AGENT_SESSION_DIR = join(directory, "sessions");
    const provider = await startProvider(agentDir);
    const { startServer } = await import("../dist/server.js");
    const token = "chat-queue-fixture";
    const server = await startServer({
      databasePath: join(directory, "workspace.sqlite"),
      conversationWorkspaceRoot: join(directory, "workspaces"),
      port: 0,
      dev: { token, origin: "http://127.0.0.1:5257" },
    });
    let peer = await connect(server.url);
    t.after(async () => {
      await peer.close();
      await server.close();
      await provider.close();
      await rm(directory, { recursive: true, force: true });
    });
    async function call(method, params) {
      const response = await peer.request(method, params);
      assert.ok("result" in response, JSON.stringify(response));
      return response.result;
    }
    await call("system.initialize", { token });
    const thread = await call("threads.create", { projectId: null });
    const threadId = thread.id;
    await writeFile(join(directory, "workspaces", threadId, "reference.txt"), "queue fixture");

    await writeFile(
      join(agentDir, "settings.json"),
      JSON.stringify({
        defaultProvider: fixtureModel.provider,
        defaultModel: fixtureModel.id,
        followUpMode: "all",
      }),
    );
    const initial = await call("chat.send", {
      threadId,
      text: "Write a streaming fixture",
      model: fixtureModel,
    });
    await peer.waitFrame(
      ({ method, params }) => method === "chat.tool" && params.tool.status === "preparing",
    );
    await call("chat.enqueue", { threadId, text: "After the run", mode: "followUp" });
    await call("chat.enqueue", { threadId, text: "One more follow-up", mode: "followUp" });
    const steering = "Inspect @reference.txt first";
    await call("chat.enqueue", { threadId, text: steering, mode: "steer" });

    await peer.close();
    peer = await connect(server.url);
    await call("system.initialize", { token });
    const queued = await call("threads.messages", { threadId });
    assert.deepEqual((await call("threads.history", { threadId, limit: 1 })).messages, queued.slice(-2));
    const pending = queued.at(-1).lifecycle.queued;
    assert.equal(pending.steering, 1);
    assert.equal(pending.followUp, 2);
    assert.deepEqual(
      pending.messages.map(({ mode, text, images }) => [mode, text, images]),
      [
        ["steer", steering, 0],
        ["followUp", "After the run", 0],
        ["followUp", "One more follow-up", 0],
      ],
    );
    assert.equal(new Set(pending.messages.map(({ id }) => id)).size, 3);
    assert.deepEqual(
      queued.map(({ id }) => id),
      [initial.userMessage.id, initial.assistantMessage.id],
    );

    provider.finishWriteArguments();
    await peer.waitFrame(({ method, params }) => method === "chat.finished" && !params.continues);
    assert.deepEqual(
      provider.requests.map(({ text }) => text),
      ["Write a streaming fixture", 'Inspect "reference.txt" first', "One more follow-up"],
    );
    const started = peer.frames.filter(({ method }) => method === "chat.started").map(({ params }) => params);
    assert.deepEqual(
      started.map(({ userMessage }) => userMessage.content),
      [steering, "After the run", "One more follow-up"],
    );
    assert.equal(started[2].replacesAssistantId, started[1].assistantMessage.id);
    assert.ok(
      peer.frames.some(
        ({ method, params }) =>
          method === "chat.tool" &&
          params.messageId === initial.assistantMessage.id &&
          params.tool.status === "done",
      ),
    );
    assert.ok(
      peer.frames.some(
        ({ method, params }) =>
          method === "chat.delta" && params.messageId === started[0].assistantMessage.id,
      ),
    );
    assert.ok(
      peer.frames.some(
        ({ method, params }) =>
          method === "chat.delta" && params.messageId === started[2].assistantMessage.id,
      ),
    );

    const messages = await call("threads.messages", { threadId });
    const tail = await call("threads.history", { threadId, limit: 1 });
    assert.deepEqual(tail.messages, messages.slice(-2));
    assert.deepEqual(
      tail.earlier.map(({ id }) => id),
      messages
        .slice(0, -2)
        .filter((m) => m.role === "user")
        .map((m) => m.id),
    );
    const older = await call("threads.history", {
      threadId,
      from: tail.earlier[0].entryId,
      limit: tail.earlier.length,
    });
    assert.deepEqual(older.earlier, []);
    assert.deepEqual([...older.messages, ...tail.messages], messages);
    await assert.rejects(call("threads.history", { threadId, from: "missing", limit: 1 }));
    assert.deepEqual(
      messages.map(({ role, content }) => [role, content]),
      [
        ["user", "Write a streaming fixture"],
        ["assistant", ""],
        ["user", steering],
        ["assistant", "Hello, Pi!"],
        ["user", "After the run"],
        ["user", "One more follow-up"],
        ["assistant", "Hello, Pi!"],
      ],
    );
    assert.equal(messages[1].tools[0].status, "done");

    const stopOffset = peer.frames.length;
    const streaming = await call("chat.send", { threadId, text: "keep streaming", model: fixtureModel });
    await peer.waitFrame(
      ({ method, params }) => method === "chat.delta" && params.messageId === streaming.assistantMessage.id,
      stopOffset,
    );
    await call("chat.enqueue", { threadId, text: "Pending when stopped", mode: "followUp" });
    await call("chat.stop", { threadId });
    const stopped = await peer.waitFrame(({ method }) => method === "chat.finished", stopOffset);
    assert.equal(stopped.params.message.status, "stopped");
    assert.deepEqual(stopped.params.message.lifecycle.queued, { steering: 0, followUp: 0, messages: [] });
    assert.ok(
      !(await call("threads.messages", { threadId })).some(
        ({ content }) => content === "Pending when stopped",
      ),
    );
    assert.ok(!provider.requests.some(({ text }) => text === "Pending when stopped"));
  },
);
