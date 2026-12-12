import assert from "node:assert/strict";
import { test } from "node:test";
import { selectLiveMessageStatus } from "../src/features/conversation/live-message-status.ts";

const toolCallPhase = { revision: 1, phase: "model", step: 1, model: { phase: "tool-call" } };
const thinking = { id: "thinking", type: "reasoning", text: "Checking styles", running: true };
const edit = { id: "edit", name: "edit", path: "tokens.css", status: "preparing" };
const activity = (...tools) => ({ id: `tools-${tools[0].id}`, type: "tools", tools });

test("the specific tool replaces the generic preparation status as tool updates arrive", () => {
  assert.deepEqual(selectLiveMessageStatus([thinking], toolCallPhase), { kind: "preparing-tools" });
  for (const status of ["preparing", "running"]) {
    const tool = { ...edit, status };
    const block = activity(tool);
    assert.deepEqual(selectLiveMessageStatus([thinking, block], toolCallPhase), { kind: "tool", block, tool });
  }
});

test("only the latest active tool is selected across batches", () => {
  const latest = { id: "bash", name: "bash", status: "preparing" };
  const completed = { id: "read", name: "read", status: "done" };
  const block = activity(latest, completed);
  assert.deepEqual(selectLiveMessageStatus([activity(edit), block]), { kind: "tool", block, tool: latest });
});

test("completed tools do not replace a new preparation placeholder", () => {
  assert.deepEqual(selectLiveMessageStatus([activity({ ...edit, status: "done" })], toolCallPhase), {
    kind: "preparing-tools",
  });
});

test("stopping replaces an in-flight activity", () => {
  assert.deepEqual(selectLiveMessageStatus([activity(edit)], { ...toolCallPhase, phase: "stopping" }), {
    kind: "stopping",
  });
});
