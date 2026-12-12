import assert from "node:assert/strict";
import { test } from "node:test";
import { RunContent } from "../../core/dist/chat/run-content.js";
import { RunLifecycle } from "../../core/dist/chat/run-lifecycle.js";
import { RunTools } from "../../core/dist/chat/run-tools.js";
import { toolInput } from "../../core/dist/chat/tool-input.js";

test("Pi stays active across turns and automatic recovery, and settles once", () => {
  const changes = [];
  const lifecycle = new RunLifecycle((state) => changes.push(state));
  const emit = (type, fields = {}) => lifecycle.observe({ type, ...fields });
  emit("agent_start");
  emit("turn_start");
  emit("message_end", { message: { role: "assistant", stopReason: "toolUse" } });
  assert.deepEqual(lifecycle.snapshot.model, { phase: "done", reason: "toolUse" });
  emit("tool_execution_start");
  assert.equal(lifecycle.snapshot.phase, "tools");
  emit("turn_end");
  emit("turn_start");
  assert.equal(lifecycle.snapshot.step, 2);
  emit("agent_end", { willRetry: true });
  emit("auto_retry_start", { attempt: 1, maxAttempts: 3, delayMs: 500 });
  assert.equal(lifecycle.snapshot.phase, "settling");
  assert.equal(lifecycle.snapshot.retry.attempt, 1);
  emit("auto_retry_end");
  emit("compaction_start", { reason: "overflow" });
  emit("summarization_retry_scheduled", { attempt: 1, maxAttempts: 2, delayMs: 1 });
  emit("summarization_retry_attempt_start");
  assert.equal(lifecycle.snapshot.summaryRetry.running, true);
  emit("summarization_retry_finished");
  emit("compaction_end", { reason: "overflow", result: {}, willRetry: true });
  assert.equal(lifecycle.snapshot.compaction.status, "done");
  emit("agent_start");
  lifecycle.stopping();
  emit("turn_end");
  assert.equal(lifecycle.snapshot.phase, "stopping");
  emit("agent_settled", { aborted: true });
  const final = lifecycle.snapshot;
  lifecycle.settled();
  assert.equal(final.phase, "settled");
  assert.equal(final.aborted, true);
  assert.equal(lifecycle.snapshot, final);
  assert.deepEqual(
    changes.map(({ revision }) => revision),
    changes.map((_, index) => index + 1),
  );
});

test("parallel tool updates are keyed by call, replace snapshots, and retain partial output on interruption", () => {
  const changes = [];
  const tools = new RunTools("/workspace", (tool) => changes.push(tool));
  const shell = { toolCallId: "shell", toolName: "bash", args: { command: "printf test" } };
  const nested = {
    toolCallId: "shell/0",
    parentToolCallId: "shell",
    toolName: "read",
    args: { path: "package.json" },
  };
  tools.observe({ type: "tool_execution_start", ...shell }, { order: 1, offset: 4 });
  tools.observe({ type: "tool_execution_start", ...nested }, {});
  tools.observe({ type: "tool_execution_end", ...nested, isError: false, result: { content: [] } }, {});
  for (const text of ["first", "first\nsecond"]) {
    tools.observe(
      { type: "tool_execution_update", ...shell, partialResult: { content: [{ type: "text", text }] } },
      {},
    );
  }
  const [interrupted, done] = tools.finish(undefined);
  assert.equal(interrupted.output, "first\nsecond");
  assert.equal(interrupted.exitCode, undefined);
  assert.equal(changes.at(-1).revision, 3);
  assert.equal(interrupted.revision, undefined);
  assert.equal(interrupted.status, "interrupted");
  assert.equal(done.parentToolCallId, "shell");
  assert.equal(done.order, 1);
  assert.equal(done.status, "done");
  assert.deepEqual(
    changes.map(({ id }) => id),
    ["shell", "shell/0", "shell/0", "shell", "shell"],
  );
});

test("tool input previews are bounded and do not expose common credential fields", () => {
  const preview = toolInput("mcp__fixture__request", {
    request: { apiKey: "private-value", query: "hello" },
  });
  assert.match(preview.text, /\[redacted\]/);
  assert.match(preview.text, /hello/);
  assert.doesNotMatch(preview.text, /private-value/);
  const file = toolInput("write", { path: "example.txt", content: "x".repeat(20_000) });
  assert.equal(file.kind, "file");
  assert.equal(file.text.length, 16_384);
  assert.equal(file.truncated, true);
});

test("stopping during tool parameter generation interrupts the tool without publishing a late preview", () => {
  const updates = [];
  const tools = new RunTools("/workspace", (tool) => updates.push(tool));
  tools.prepare(
    { id: "write-1", name: "write", arguments: { path: "unfinished.txt", content: "draft" } },
    {},
    false,
  );
  assert.equal(tools.snapshot[0].status, "preparing");
  assert.deepEqual(tools.finish(undefined), [
    {
      id: "write-1",
      name: "write",
      path: "unfinished.txt",
      status: "interrupted",
      offset: undefined,
      order: undefined,
    },
  ]);
  assert.deepEqual(updates, []);
});

test("a retried model step replaces failed text and reasoning without removing earlier steps", () => {
  const replacements = [];
  const content = new RunContent(
    () => {},
    () => {},
    () => replacements.push(content.text),
  );
  const message = (text, stopReason) => ({ content: [{ type: "text", text }], stopReason });
  content.startMessage();
  content.finishMessage(message("earlier", "toolUse"));
  content.startMessage();
  const failed = message("failed attempt", "error");
  failed.content.unshift({ type: "thinking", thinking: "failed reasoning" });
  content.finishMessage(failed);
  assert.match(content.text, /failed attempt/);
  assert.equal(content.reasoning[0].text, "failed reasoning");
  content.retryMessage();
  assert.equal(content.text, "earlier");
  assert.equal(content.reasoning, undefined);
  assert.equal(content.revision, 1);
  assert.deepEqual(replacements, ["earlier"]);
  content.startMessage();
  content.finishMessage(message("new answer", "stop"));
  assert.match(content.text, /^earlier\s+new answer$/);
});
