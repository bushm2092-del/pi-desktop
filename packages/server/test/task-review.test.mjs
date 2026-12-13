import assert from "node:assert/strict";
import { symlink, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { connect } from "./support/peer.mjs";
import { startProvider } from "./support/provider.mjs";

test("board reviews use independent Pi sessions and bounded corrections", { timeout: 30000 }, async (t) => {
  const root = await mkdtemp(join(tmpdir(), "pi-review-"));
  process.env.PI_CODING_AGENT_DIR = join(root, "agent");
  process.env.PI_CODING_AGENT_SESSION_DIR = join(root, "sessions");
  const verdicts = [];
  const provider = await startProvider(
    process.env.PI_CODING_AGENT_DIR,
    undefined,
    undefined,
    async (text) => {
      if (text.startsWith('{"criteria"')) return (await verdicts.shift()) ?? "invalid";
    },
  );
  const webRoot = join(root, "web");
  await mkdir(webRoot);
  await writeFile(join(webRoot, "index.html"), "<html><head></head><body></body></html>");
  const { startServer } = await import("../dist/server.js");
  const server = await startServer({ port: 0, webRoot, databasePath: join(root, "data.db") });
  const peer = await connect(server.url);
  t.after(async () => {
    await peer.close();
    await server.close();
    await provider.close();
    await rm(root, { recursive: true, force: true });
  });
  async function rpc(method, params) {
    const { result, error } = await peer.request(method, params);
    assert.ifError(error);
    return result;
  }
  const token = (await (await fetch(server.url)).text()).match(/name="pi-rpc-token" content="([^"]+)"/)?.[1];
  await rpc("system.initialize", { token });
  const create = async (mode = "auto", text = "Say hello") => {
    const { id } = await rpc("threads.create", {
      projectId: null,
      boardColumn: "todo",
      review: { mode, criteria: "Greeting" },
    });
    await rpc("chat.send", { threadId: id, text });
    return id;
  };
  const wait = async (id, phase) => {
    let row;
    for (let i = 0; i < 120; i++) {
      row = (await rpc("threads.list")).find((t) => t.id === id);
      if (row.review?.phase === phase && !row.running) return row;
      await delay(40);
    }
    assert.fail(JSON.stringify(row));
  };
  const verdict = (decision, risk = "low", correction = "") =>
    JSON.stringify({ decision, risk, summary: "Greeting checked", evidence: "Hello, Pi!", correction });
  const fix = verdict("request_changes", "low", "Add a greeting");
  const pass = verdict("approved");
  verdicts.push(fix, pass);
  const id = await create();
  const done = await wait(id, "approved");
  assert.equal(done.board.column, "done");
  assert.equal(done.review.history.length, 2);
  assert.equal((await rpc("threads.list")).length, 1);
  const [original, review, repair, again] = provider.requests;
  assert.equal(provider.requests.length, 4);
  assert.deepEqual(review.tools.map((t) => t.function.name).sort(), ["find", "grep", "ls", "read"]);
  assert.match(review.messages[0].content, /Independently evaluate/);
  assert.match(review.text, /Hello, Pi!/);
  assert.match(repair.text, /Add a greeting/);
  assert.doesNotMatch(
    JSON.stringify(repair.messages),
    /Greeting checked|Independently evaluate|request_changes/,
  );
  assert.equal(original.messages[0].content, repair.messages[0].content);
  assert.equal(again.messages.filter((m) => m.role === "user").length, 1);
  assert.equal((await rpc("threads.messages", { threadId: id })).length, 4);
  verdicts.push(fix, fix);
  assert.equal((await wait(await create(), "limit")).review.attempts, 1);
  verdicts.push(pass);
  assert.equal((await wait(await create("assist"), "waiting")).board.column, "review");
  verdicts.push(verdict("approved", "high"));
  assert.equal((await wait(await create(), "waiting")).review.history[0].decision, "needs_approval");
  await wait(await create(), "interrupted");
  const human = await wait(await create("human"), "waiting");
  assert.equal(human.review.history.length, 0);
  await rpc("threads.review", { id: human.id, revision: human.review.revision, action: { kind: "approve" } });
  await wait(human.id, "approved");
  const slow = Promise.withResolvers();
  verdicts.push(slow.promise);
  const paused = await create();
  await wait(paused, "reviewing");
  await rpc("threads.placeOnBoard", { id: paused, target: { column: "paused" } });
  slow.resolve(pass);
  await delay(100);
  assert.equal((await wait(paused, "idle")).board.column, "paused");
  verdicts.length = 0;
  const before = provider.requests.length;
  verdicts.push(pass);
  const queued = await create("auto", "Write a streaming fixture");
  await peer.waitFrame(
    ({ method, params }) =>
      method === "chat.tool" && params.threadId === queued && params.tool.status === "preparing",
  );
  await rpc("chat.enqueue", { threadId: queued, text: "One more request", mode: "followUp" });
  provider.finishWriteArguments();
  await wait(queued, "approved");
  const checks = provider.requests.slice(before).filter((r) => r.text.startsWith('{"criteria"'));
  assert.equal(checks.length, 1);
  assert.match(checks[0].text, /One more request/);
  assert.equal(JSON.parse(checks[0].text).artifacts[0].text, "first line\nsecond line");

  const stopped = await create("auto", "keep streaming");
  await peer.waitFrame(({ method, params }) => method === "chat.delta" && params.threadId === stopped);
  await rpc("chat.stop", { threadId: stopped });
  assert.equal((await wait(stopped, "idle")).review.history.length, 0);
  const failed = await create("auto", "reject this request");
  assert.equal((await wait(failed, "idle")).review.history.length, 0);
  verdicts.push(...[1, 2, 3, 4].map((i) => verdict("request_changes", "low", "Fix " + i)));
  assert.equal((await wait(await create(), "limit")).review.attempts, 3);

  const delayed = Promise.withResolvers();
  verdicts.push(delayed.promise, verdict("needs_input"));
  const changed = await create();
  const old = await wait(changed, "reviewing");
  while (verdicts.length === 2) await delay(10);
  await rpc("chat.send", { threadId: changed, text: "New instructions" });
  delayed.resolve(pass);
  const pending = await wait(changed, "waiting");
  assert.equal(pending.review.history.length, 1);
  assert.equal(pending.review.history[0].decision, "needs_input");
  assert.ok(
    (
      await peer.request("threads.review", {
        id: changed,
        revision: old.review.revision,
        action: { kind: "approve" },
      })
    ).error,
  );
  assert.equal((await wait(changed, "waiting")).board.column, "review");

  const image = {
    mimeType: "image/png",
    data: "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAIAAABvFaqvAAAAIElEQVR4nGP4z8BAFUQdU0YNGjVo1KBRg0YNGjWIIgQABMo93z5bbNQAAAAASUVORK5CYII=",
  };
  verdicts.push(pass);
  await rpc("chat.send", { threadId: changed, text: "Compare with this image", images: [image] });
  await wait(changed, "approved");
  assert.deepEqual(provider.requests.at(-1).images, ["data:image/png;base64," + image.data]);
  assert.deepEqual(JSON.parse(provider.requests.at(-1).text).conversation.at(-2).images, [1]);
});

test("review tools scope file access and project checks", async (t) => {
  const { workspaceTools } = await import("../../core/dist/task-review/workspace-tools.js");
  const root = await mkdtemp(join(tmpdir(), "review-files-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cwd = join(root, "project");
  await mkdir(cwd);
  await writeFile(join(root, "outside"), "private");
  await symlink(join(root, "outside"), join(cwd, "link"));
  await writeFile(join(cwd, ".env"), "secret");
  await writeFile(join(cwd, "readme.txt"), "Hello review");
  await writeFile(
    join(cwd, "package.json"),
    JSON.stringify({ scripts: { test: 'node -e "console.log(42)"' } }),
  );
  const tools = await workspaceTools(cwd, true, "Check project; pnpm test");
  const call = (name, args) =>
    tools
      .find((t) => t.name === name)
      .execute("call", args)
      .then((r) => r.content[0].text);
  for (const path of ["../outside", "link", ".env"]) await assert.rejects(call("read", { path }));
  assert.match(await call("read", { path: "readme.txt" }), /Hello review/);
  assert.match(await call("grep", { query: "Hello" }), /readme.txt/);
  assert.match(await call("run_check", { script: "test" }), /^Passed/);
  await assert.rejects(call("run_check", { script: "build" }));
  for (const [trusted, criteria] of [
    [false, "pnpm test"],
    [true, "do not run pnpm test"],
  ])
    assert.ok(!(await workspaceTools(cwd, trusted, criteria)).some((t) => t.name === "run_check"));
});
