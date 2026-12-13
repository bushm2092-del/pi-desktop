import assert from "node:assert/strict";
import { access, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { defaultWorkspacePreferences } from "@pi-desktop/protocol";
import { connect } from "./support/peer.mjs";
import { fixtureModel, startProvider } from "./support/provider.mjs";

test(
  "authenticated WebSocket workspace uses real Pi sessions and survives reconnect and restart",
  { timeout: 30_000 },
  async (t) => {
    const home = await realpath(await mkdtemp(join(tmpdir(), "pi-desktop-integration-")));
    const agentDir = join(home, "pi");
    const originalAgentDir = process.env.PI_CODING_AGENT_DIR;
    const originalSessionDir = process.env.PI_CODING_AGENT_SESSION_DIR;
    process.env.PI_CODING_AGENT_DIR = agentDir;
    process.env.PI_CODING_AGENT_SESSION_DIR = join(home, "sessions");

    let provider;
    let server;
    let peer;
    t.after(async () => {
      await peer?.close();
      await server?.close();
      await provider?.close();
      if (originalAgentDir === undefined) delete process.env.PI_CODING_AGENT_DIR;
      else process.env.PI_CODING_AGENT_DIR = originalAgentDir;
      if (originalSessionDir === undefined) delete process.env.PI_CODING_AGENT_SESSION_DIR;
      else process.env.PI_CODING_AGENT_SESSION_DIR = originalSessionDir;
      await rm(home, { recursive: true, force: true });
    });

    provider = await startProvider(agentDir);
    const { startServer } = await import("../dist/server.js");
    const cwd = join(home, "workspace");
    const webRoot = join(home, "web");
    await mkdir(cwd);
    await writeFile(join(cwd, "tool-fixture.txt"), "PI Tool Test");
    await mkdir(webRoot);
    await writeFile(join(webRoot, "index.html"), "<!doctype html><html><head></head><body></body></html>");
    const alias = join(home, "workspace-alias");
    await symlink(cwd, alias);
    const databasePath = join(home, "desktop.sqlite");

    const { openSession } = await import("../../core/dist/sessions/pi-sessions.js");
    const original = openSession({ cwd, sessionFile: null });
    const importedPromptId = original.appendMessage({
      role: "user",
      content: "Imported prompt",
      timestamp: Date.now(),
    });
    const importedCall = {
      role: "assistant",
      api: "openai-completions",
      provider: fixtureModel.provider,
      model: fixtureModel.id,
      stopReason: "stop",
      usage: {
        input: 20,
        output: 5,
        cacheRead: 40,
        cacheWrite: 10,
        totalTokens: 75,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
      },
    };
    original.appendMessage({
      ...importedCall,
      content: [
        { type: "text", text: "Imported reply" },
        {
          type: "thinking",
          thinking: "[Reasoning redacted]",
          redacted: true,
          thinkingSignature: "redacted-history-fixture",
        },
        { type: "thinking", thinking: "A visible check.", thinkingSignature: "private-signature-fixture" },
        { type: "text", text: "Imported conclusion" },
      ],
      timestamp: Date.now(),
    });
    const compactionId = original.appendCompaction("Imported summary", importedPromptId, 1234);
    original.appendMessage({
      ...importedCall,
      content: [{ type: "text", text: "Imported follow-up" }],
      timestamp: Date.now(),
    });
    const originalFile = original.getSessionFile();
    const originalContents = await readFile(originalFile, "utf8");
    const reopened = openSession({ cwd, sessionFile: originalFile });
    assert.equal(reopened.getSessionDir(), process.env.PI_CODING_AGENT_SESSION_DIR);

    server = await startServer({ port: 0, webRoot, databasePath, personalDirectory: home });

    const html = await fetch(server.url);
    assert.equal(html.headers.get("cache-control"), "no-store");
    const token = (await html.text()).match(/name="pi-rpc-token" content="([^"]+)"/)?.[1];
    assert.ok(token);
    await assert.rejects(connect(server.url, { origin: "http://example.invalid" }), /403/);

    peer = await connect(server.url);
    assert.equal((await peer.request("projects.list")).error.code, -32004);
    assert.equal((await peer.request("system.initialize", { token: "incorrect" })).error.code, -32004);
    assert.deepEqual((await peer.request("system.initialize", { token })).result, { nativeFolders: false });

    async function call(method, params) {
      const response = await peer.request(method, params);
      assert.ok("result" in response, JSON.stringify(response));
      return response.result;
    }

    assert.equal((await peer.request("toString")).error.code, -32601);
    assert.deepEqual(await call("settings.get"), defaultWorkspacePreferences);
    assert.equal((await peer.request("settings.update", { theme: "invalid" })).error.code, -32602);
    assert.equal((await peer.request("settings.update", { locale: "fr" })).error.code, -32602);
    assert.equal((await peer.request("settings.update", { codeModeEnabled: "true" })).error.code, -32602);
    const taskDefaults = { projectId: null, column: "doing", review: { mode: "auto", model: fixtureModel } };
    assert.equal((await peer.request("settings.update", { taskDefaults: { ...taskDefaults, column: "invalid" } })).error.code, -32602);
    const customPreferences = {
      taskDefaults,
      theme: "dark",
      locale: "zh-CN",
      browserAutomationEnabled: false,
      codeModeEnabled: false,
    };
    const preferences = await call("settings.update", customPreferences);
    assert.deepEqual(preferences, { ...defaultWorkspacePreferences, ...customPreferences });
    assert.deepEqual(await call("settings.update", { sendWithEnter: false }), {
      ...preferences,
      sendWithEnter: false,
    });
    assert.match(await (await fetch(server.url)).text(), /name="pi-locale" content="zh-CN"/);
    const beforeBatch = peer.frames.length;
    peer.socket.send(
      JSON.stringify([
        { jsonrpc: "2.0", id: "batch", method: "projects.list" },
        { jsonrpc: "2.0", method: "partitions.list" },
        { jsonrpc: "1.0" },
      ]),
    );
    const batch = await peer.waitFrame(Array.isArray, beforeBatch);
    assert.deepEqual(
      batch.map(({ id, error }) => [id, error?.code]),
      [
        ["batch", undefined],
        [null, -32600],
      ],
    );
    assert.equal((await peer.request("projects.create", { name: "", path: cwd })).error.code, -32602);
    assert.equal(
      (await peer.request("projects.create", { name: "Missing", path: join(home, "missing") })).error.code,
      -32006,
    );

    const project = await call("projects.create", { name: "Workspace", path: cwd });
    assert.equal(
      (await peer.request("projects.create", { name: "Duplicate", path: alias })).error.code,
      -32002,
    );
    assert.equal(
      (await call("projects.update", { id: project.id, pinned: true, partition: "Work" })).pinned,
      true,
    );
    assert.deepEqual(await call("partitions.list"), ["Work"]);
    const imported = (await call("threads.list")).find(({ title }) => title === "Imported prompt");
    assert.equal(imported.projectId, project.id);
    assert.equal(imported.preview, "Imported prompt");
    assert.equal(imported.unreadVersion, undefined);
    const importedMessages = await call("threads.messages", { threadId: imported.id });
    assert.deepEqual(
      importedMessages.map(({ content }) => content),
      ["Imported prompt", "Imported reply\n\nImported conclusion\n\nImported follow-up"],
    );
    assert.deepEqual(importedMessages[1].reasoning, [
      { order: 1, offset: "Imported reply".length, text: "", running: false },
      { order: 2, offset: "Imported reply".length, text: "A visible check.", running: false },
    ]);
    assert.deepEqual(importedMessages[1].usage, {
      calls: 2,
      input: 40,
      output: 10,
      cacheRead: 80,
      cacheWrite: 20,
      total: 150,
    });
    assert.deepEqual(importedMessages[1].compactionPoints, [
      {
        id: compactionId,
        offset: "Imported reply\n\nImported conclusion".length,
        order: 4,
        tokensBefore: 1234,
        createdAt: Date.parse(original.getBranch().find(({ id }) => id === compactionId).timestamp),
      },
    ]);
    const importedUsage = await call("threads.usage", { threadId: imported.id });
    assert.equal(importedUsage.total, 150);
    assert.equal(importedUsage.cacheRead, 80);
    assert.equal(importedUsage.cacheWrite, 20);
    assert.equal(importedUsage.compactionCount, 1);
    await call("projects.remove", { id: project.id });
    assert.deepEqual(await call("projects.list"), []);
    assert.ok(!(await call("threads.list")).some(({ id }) => id === imported.id));
    await access(cwd);
    assert.equal(await readFile(originalFile, "utf8"), originalContents);
    assert.equal((await call("projects.create", { name: "Restored", path: cwd })).id, project.id);
    assert.ok((await call("threads.list")).some(({ id }) => id === imported.id));
    assert.equal(
      (await call("threads.update", { id: imported.id, title: "Renamed", archived: true })).archived,
      true,
    );
    await call("threads.delete", { id: imported.id });
    assert.ok(!(await call("threads.list")).some(({ id }) => id === imported.id));
    await assert.rejects(access(originalFile));
    await access(cwd);
    assert.equal((await peer.request("threads.delete", { id: imported.id })).error.code, -32001);

    const model = (await call("models.list")).find(
      ({ provider, id }) => provider === fixtureModel.provider && id === fixtureModel.id,
    );
    assert.ok(model);
    assert.deepEqual(await call("models.default", { projectId: null }), { ...model, thinkingLevel: "off" });
    assert.deepEqual(await call("models.default", { projectId: project.id }), {
      ...model,
      thinkingLevel: "off",
    });
    const threadId = (await call("threads.create", { projectId: project.id })).id;
    assert.deepEqual(await call("threads.model", { threadId }), model);
    const threadActivity = async () => (await call("threads.list")).find(({ id }) => id === threadId);
    await call("workspace.update", {
      activeThreadId: threadId,
      modelChoices: {
        [threadId]: { model: fixtureModel, effort: "off" },
      },
    });
    await call("workspace.update", { readingPositions: { [threadId]: 180 } });
    assert.equal((await call("workspace.get")).readingPositions[threadId], 180);
    const position = { entryId: "saved-turn", offset: -24 };
    await call("workspace.update", { readingPositions: { [threadId]: position } });
    const savedView = {
      activeThreadId: threadId,
      modelChoices: { [threadId]: { model: fixtureModel, effort: "off" } },
      readingPositions: { [threadId]: position },
    };
    assert.deepEqual(await call("workspace.get"), savedView);
    const image = {
      mimeType: "image/png",
      data: "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAIAAABvFaqvAAAAIElEQVR4nGP4z8BAFUQdU0YNGjVo1KBRg0YNGjWIIgQABMo93z5bbNQAAAAASUVORK5CYII=",
    };
    assert.equal(
      (
        await peer.request("chat.send", {
          threadId,
          text: "Invalid attachment",
          images: [{ ...image, mimeType: "image/svg+xml" }],
        })
      ).error.code,
      -32602,
    );
    const first = peer.frames.length;
    const { userMessage, assistantMessage } = await call("chat.send", {
      threadId,
      text: "First request",
      thinkingLevel: "off",
      images: [image],
    });
    assert.deepEqual(userMessage.images, [image]);
    assert.equal(assistantMessage.status, "streaming");
    const finished = await peer.waitFrame(({ method }) => method === "chat.finished", first);
    assert.equal(finished.params.message.id, assistantMessage.id);
    assert.equal(finished.params.message.content, "Hello, Pi!");
    assert.equal(finished.params.message.reasoning, undefined);
    assert.equal(finished.params.message.status, "done");
    assert.deepEqual(finished.params.userMessage.images, [image]);
    const initialActivity = await threadActivity();
    assert.equal(initialActivity.preview, "Hello, Pi!");
    assert.ok(initialActivity.unreadVersion > 0);
    const seen = { scope: "thread", threadId, version: initialActivity.unreadVersion };
    const readOffset = peer.frames.length;
    await call("threads.markRead", seen);
    await peer.waitFrame(({ method }) => method === "threads.readChanged", readOffset);
    assert.equal((await threadActivity()).unreadVersion, undefined);
    const sequence = peer.frames.slice(first);
    assert.equal(sequence[0].result.assistantMessage.id, assistantMessage.id);
    assert.equal(sequence[1].method, "chat.started");
    assert.ok(sequence.some(({ method, params }) => method === "chat.delta" && params.offset === 0));
    assert.equal(provider.requests.at(-1).path, "/v1/chat/completions");
    assert.equal(provider.requests.at(-1).model, fixtureModel.id);
    assert.deepEqual(provider.requests.at(-1).images, [`data:${image.mimeType};base64,${image.data}`]);

    const modelsFile = join(agentDir, "models.json");
    const catalog = JSON.parse(await readFile(modelsFile, "utf8"));
    const nextDefault = "next-default";
    catalog.providers[fixtureModel.provider].models.push({
      id: nextDefault,
      name: "Next default model",
      reasoning: true,
    });
    await writeFile(modelsFile, JSON.stringify(catalog));
    const settingsFile = join(agentDir, "settings.json");
    const settings = JSON.parse(await readFile(settingsFile, "utf8"));
    const nextModel = { provider: fixtureModel.provider, id: nextDefault };
    const scope = { projectId: project.id };
    const savedDefault = await call("models.updateDefault", {
      ...scope,
      change: { kind: "model", model: nextModel },
    });
    assert.equal(savedDefault.id, nextDefault);
    const savedEffort = await call("models.updateDefault", {
      ...scope,
      change: { kind: "thinking", model: nextModel, thinkingLevel: "high" },
    });
    assert.equal(savedEffort.thinkingLevel, "high");
    assert.deepEqual(await call("models.default", { projectId: null }), savedEffort);
    assert.deepEqual(JSON.parse(await readFile(settingsFile, "utf8")), {
      ...settings,
      defaultModel: nextDefault,
      modelThinkingLevels: { [`${nextModel.provider}/${nextModel.id}`]: "high" },
    });
    assert.equal(
      (
        await peer.request("models.updateDefault", {
          ...scope,
          change: { kind: "thinking", model: fixtureModel, thinkingLevel: "high" },
        })
      ).error.data.issue,
      "unsupportedThinkingLevel",
    );
    const automaticEffort = await call("models.updateDefault", {
      ...scope,
      change: { kind: "thinking", model: nextModel, thinkingLevel: null },
    });
    assert.equal(automaticEffort.thinkingLevel, savedDefault.thinkingLevel);
    assert.deepEqual(await call("threads.model", { threadId }), model);
    await writeFile(settingsFile, JSON.stringify(settings));

    const toolOffset = peer.frames.length;
    const toolTurn = await call("chat.send", {
      threadId,
      text: "Read the fixture file",
      model: fixtureModel,
    });
    const toolFinished = await peer.waitFrame(({ method }) => method === "chat.finished", toolOffset);
    const expectedTool = {
      id: "read-fixture",
      name: "read",
      status: "done",
      offset: 0,
      order: 0,
      path: "tool-fixture.txt",
    };
    const [{ durationMs: readDuration, ...readFields }] = toolFinished.params.message.tools;
    assert.deepEqual(readFields, expectedTool);
    assert.ok(readDuration >= 0);
    assert.equal(toolFinished.params.message.lifecycle.phase, "settled");
    const lifecycleFrames = peer.frames.slice(toolOffset).filter(({ method }) => method === "chat.lifecycle");
    assert.ok(lifecycleFrames.some(({ params }) => params.lifecycle.phase === "tools"));
    assert.ok(lifecycleFrames.some(({ params }) => params.lifecycle.step >= 2));
    await call("threads.markRead", seen);
    assert.ok((await threadActivity()).unreadVersion > seen.version);
    assert.deepEqual(
      peer.frames
        .slice(toolOffset)
        .filter(({ method, params }) => method === "chat.tool" && params.tool.status !== "preparing")
        .map(({ params }) => [params.messageId, params.tool.status]),
      [
        [toolTurn.assistantMessage.id, "running"],
        [toolTurn.assistantMessage.id, "done"],
      ],
    );

    const writeOffset = peer.frames.length;
    const writing = await call("chat.send", {
      threadId,
      text: "Write a streaming fixture",
      model: fixtureModel,
    });
    const firstInput = await peer.waitFrame(
      ({ method, params }) =>
        method === "chat.tool" && params.tool.status === "preparing" && params.tool.input?.kind === "file",
      writeOffset,
    );
    assert.equal(firstInput.params.tool.input.text, "first line");
    assert.equal(firstInput.params.tool.path, "streaming-preview.txt");
    assert.equal(firstInput.params.messageId, writing.assistantMessage.id);
    const preparing = (await call("threads.messages", { threadId })).at(-1);
    assert.deepEqual(preparing.tools[0], firstInput.params.tool);
    const target = join(cwd, "streaming-preview.txt");
    await assert.rejects(access(target), { code: "ENOENT" });
    provider.finishWriteArguments();
    const writeFinished = await peer.waitFrame(({ method }) => method === "chat.finished", writeOffset);
    assert.equal(await readFile(target, "utf8"), "first line\nsecond line");
    assert.equal(writeFinished.params.message.tools[0].status, "done");
    assert.equal(writeFinished.params.message.tools[0].input, undefined);
    assert.ok(
      peer.frames
        .slice(writeOffset)
        .some(
          ({ method, params }) =>
            method === "chat.tool" &&
            params.tool.status === "preparing" &&
            params.tool.input?.text === "first line\nsecond line",
        ),
    );

    const cancelToolOffset = peer.frames.length;
    const cancelledToolTurn = await call("chat.send", {
      threadId,
      text: "Run a slow fixture tool",
      model: fixtureModel,
    });
    await peer.waitFrame(
      ({ method, params }) => method === "chat.tool" && params.tool.status === "running",
      cancelToolOffset,
    );
    await call("chat.stop", { threadId });
    const cancelledTool = await peer.waitFrame(({ method }) => method === "chat.finished", cancelToolOffset);
    const expectedCancelledTool = {
      id: "slow-fixture-tool",
      name: "bash",
      status: "interrupted",
      offset: 0,
      order: 0,
      command: "sleep 5",
      output: "Command aborted",
      cwd,
    };
    const [{ durationMs: cancelledDuration, ...cancelledFields }] = cancelledTool.params.message.tools;
    assert.deepEqual(cancelledFields, expectedCancelledTool);
    assert.equal(cancelledTool.params.message.lifecycle.phase, "settled");
    assert.ok(
      peer.frames
        .slice(cancelToolOffset)
        .some(({ method, params }) => method === "chat.lifecycle" && params.lifecycle.phase === "stopping"),
    );
    assert.ok(cancelledDuration === undefined || cancelledDuration >= 0);

    const failingToolOffset = peer.frames.length;
    const failingTool = await call("chat.send", {
      threadId,
      text: "Run a failing fixture tool",
      model: fixtureModel,
    });
    const toolFailure = await peer.waitFrame(({ method }) => method === "chat.finished", failingToolOffset);
    const [failedCommand] = toolFailure.params.message.tools;
    assert.equal(failedCommand.command, "printf fixture; exit 7");
    assert.equal(failedCommand.status, "failed");
    assert.equal(failedCommand.exitCode, 7);
    assert.equal(failedCommand.cwd, cwd);
    assert.match(failedCommand.output, /fixture/);
    assert.ok(failedCommand.durationMs >= 0);
    const liveOutput = peer.frames
      .slice(failingToolOffset)
      .find(
        ({ method, params }) =>
          method === "chat.tool" &&
          params.tool.status === "running" &&
          params.tool.output?.includes("fixture"),
      );
    assert.ok(liveOutput, "Pi Bash output reaches WebSocket clients before tool completion");
    assert.equal(liveOutput.params.tool.exitCode, undefined);

    const next = peer.frames.length;
    const slow = await call("chat.send", { threadId, text: "keep streaming", model: fixtureModel });
    await peer.waitFrame(({ method }) => method === "chat.delta", next);
    const duplicate = await peer.request("chat.send", { threadId, text: "duplicate", model: fixtureModel });
    assert.equal(duplicate.error.code, -32003);

    await peer.close();
    peer = await connect(server.url);
    await call("system.initialize", { token });
    const partial = (await call("threads.messages", { threadId })).at(-1);
    assert.equal((await threadActivity()).running, true);
    assert.equal(partial.id, slow.assistantMessage.id);
    assert.equal(partial.status, "streaming");
    assert.equal(partial.lifecycle.phase, "model");
    assert.equal(partial.lifecycle.step, 1);
    assert.equal(partial.content, "你好😀\ufffd");
    await call("chat.stop", { threadId });
    const stopped = await peer.waitFrame(({ method }) => method === "chat.finished");
    assert.equal(stopped.params.message.status, "stopped");
    assert.equal(stopped.params.message.content, "你好😀");
    assert.equal(provider.requests.filter(({ text }) => text === "keep streaming").length, 1);
    assert.ok(!provider.requests.some(({ text }) => text === "duplicate"));

    const reasoningOffset = peer.frames.length;
    await call("chat.send", { threadId, text: "Think and read the fixture file", model: fixtureModel });
    const {
      params: { message: reasoned },
    } = await peer.waitFrame(({ method }) => method === "chat.finished", reasoningOffset);
    const progress = "I will read the fixture. 📄";
    assert.equal(reasoned.content, `${progress}\n\nHello, Pi!`);
    assert.equal(reasoned.finalResponseStart, progress.length);
    assert.equal(reasoned.content.slice(reasoned.finalResponseStart).trim(), "Hello, Pi!");
    assert.deepEqual(reasoned.reasoning, [
      { order: 0, offset: 0, text: "Check which file was requested.", running: false },
      { order: 3, offset: progress.length, text: "Review the file result.", running: false },
    ]);
    assert.deepEqual(
      reasoned.tools.map(({ durationMs: _duration, ...tool }) => tool),
      [{ ...expectedTool, offset: progress.length, order: 2 }],
    );
    const trace = peer.frames.slice(reasoningOffset).flatMap(({ method, params }) => {
      if (method === "chat.reasoning" && params.block.text) {
        return [[params.block.order, params.block.running, params.block.text]];
      }
      if (method === "chat.tool" && params.tool.status === "running") {
        return [["tool", params.tool.order]];
      }
      if (method === "chat.delta") return [["text", params.delta]];
      return [];
    });
    assert.deepEqual(trace, [
      [0, true, "Check which file was requested."],
      [0, false, "Check which file was requested."],
      ["text", progress],
      ["tool", 2],
      [3, true, "Review the file result."],
      [3, false, "Review the file result."],
      ["text", "\n\nHello"],
      ["text", ", Pi!"],
    ]);

    const thinkingOffset = peer.frames.length;
    await call("chat.send", { threadId, text: "keep thinking", model: fixtureModel });
    await peer.waitFrame(
      ({ method, params }) => method === "chat.reasoning" && params.block.text.length > 0,
      thinkingOffset,
    );
    await peer.close();
    peer = await connect(server.url);
    await call("system.initialize", { token });
    const thinking = (await call("threads.messages", { threadId })).at(-1);
    const partialThought = { order: 0, offset: 0, text: "Check the available context." };
    assert.equal(thinking.content, "");
    const [{ revision, ...liveThought }] = thinking.reasoning;
    assert.ok(revision > 0);
    assert.deepEqual(liveThought, { ...partialThought, running: true });
    await call("chat.stop", { threadId });
    const {
      params: { message: stoppedThought },
    } = await peer.waitFrame(({ method }) => method === "chat.finished");
    assert.equal(stoppedThought.status, "stopped");
    assert.equal(stoppedThought.content, "");
    assert.deepEqual(stoppedThought.reasoning, [{ ...partialThought, running: false }]);

    const encryptedOffset = peer.frames.length;
    await call("chat.send", { threadId, text: "encrypted reasoning only", model: fixtureModel });
    const {
      params: { message: encrypted },
    } = await peer.waitFrame(({ method }) => method === "chat.finished", encryptedOffset);
    assert.equal(encrypted.content, "");
    assert.deepEqual(encrypted.reasoning, [{ order: 0, offset: 0, text: "", running: false }]);
    assert.ok(!JSON.stringify(peer.frames.slice(encryptedOffset)).includes("opaque-reasoning-fixture"));

    const failureOffset = peer.frames.length;
    await call("chat.send", { threadId, text: "reject this request", model: fixtureModel });
    const failed = await peer.waitFrame(({ method }) => method === "chat.finished", failureOffset);
    assert.equal(failed.params.message.status, "failed");

    // The board only changes placement metadata on the original session.
    const originalThread = await threadActivity();
    assert.equal(originalThread.board, undefined);
    const task = await call("threads.create", { projectId: project.id, boardColumn: "todo" });
    assert.deepEqual(task.board, { column: "todo", position: 0 });
    const place = (id, target) => call("threads.placeOnBoard", { id, target });
    const before = (await call("threads.list")).map(t => t.id);
    await place(threadId, { column: "doing" });
    await place(threadId, { column: "todo", anchor: { id: task.id, position: "before" } });
    assert.deepEqual((await threadActivity()).board, { column: "todo", position: 0 });
    await place(threadId, { column: "todo", anchor: { id: task.id, position: "after" } });
    assert.deepEqual((await threadActivity()).board, { column: "todo", position: 1 });
    assert.deepEqual((await call("threads.list")).map(t => t.id), before);
    assert.equal((await peer.request("threads.placeOnBoard", {id:threadId, target:{column:"other"}})).error.code, -32602);
    assert.ok((await peer.request("threads.placeOnBoard", {
      id:threadId, target:{column:"done",anchor:{id:task.id,position:"after"}}
    })).error);
    await peer.close();
    await server.close();
    server = await startServer({ port: 0, webRoot, databasePath, personalDirectory: home });
    peer = await connect(server.url);
    await call("system.initialize", { token });
    assert.deepEqual((await threadActivity()).board, { column: "todo", position: 1 });
    await place(threadId, null);
    assert.deepEqual(await threadActivity(), originalThread);
    await call("threads.delete", {id:task.id});
    const history = await call("threads.messages", { threadId });
    assert.deepEqual(await call("workspace.get"), savedView);
    assert.deepEqual(await call("settings.get"), { ...preferences, sendWithEnter: false });
    assert.deepEqual(history.find(({ id }) => id === userMessage.id).images, [image]);
    assert.deepEqual(history.find(({ id }) => id === toolTurn.assistantMessage.id).tools, [
      { ...expectedTool, durationMs: readDuration },
    ]);
    assert.deepEqual(
      history.find(({ id }) => id === cancelledToolTurn.assistantMessage.id).tools,
      cancelledTool.params.message.tools,
    );
    assert.deepEqual(history.find(({ id }) => id === failingTool.assistantMessage.id).tools, [failedCommand]);
    assert.equal(history.find(({ id }) => id === assistantMessage.id).content, "Hello, Pi!");
    assert.equal(history.find(({ id }) => id === slow.assistantMessage.id).status, "stopped");
    assert.equal(history.find(({ id }) => id === slow.assistantMessage.id).content, "你好😀");
    for (const message of [reasoned, stoppedThought, encrypted]) {
      assert.deepEqual(history.find(({ id }) => id === message.id).reasoning, message.reasoning);
    }
    const replayed = history.find(({ id }) => id === reasoned.id);
    assert.equal(replayed.finalResponseStart, reasoned.finalResponseStart);
    assert.equal(replayed.content.slice(replayed.finalResponseStart).trim(), "Hello, Pi!");
    assert.ok(replayed.finishedAt - replayed.createdAt >= 50);
    assert.equal(history.at(-1).status, "failed");
    assert.ok((await threadActivity()).unreadVersion > seen.version);
    await call("threads.markRead", { scope: "all" });
    assert.equal((await threadActivity()).unreadVersion, undefined);
    assert.equal((await call("projects.list"))[0].pinned, true);
    assert.ok(!(await call("threads.list")).some(({ id }) => id === imported.id));
    const ordinary = await call("threads.create", { projectId: null });
    assert.equal(ordinary.projectId, null);
    assert.deepEqual(await call("threads.messages", { threadId: ordinary.id }), []);
    assert.equal((await peer.request("folders.pick")).error.code, -32005);
  },
);
