import assert from "node:assert/strict";
import { test } from "node:test";
import { createMessageBatch } from "../src/features/conversation/message-batch.ts";

test("stream changes share a frame, preserve order, and flush before finish and in the background", (t) => {
  const frames = new Map();
  let next = 0;
  globalThis.document = { hidden: false };
  globalThis.requestAnimationFrame = (callback) => {
    frames.set(++next, callback);
    return next;
  };
  globalThis.cancelAnimationFrame = (id) => frames.delete(id);
  t.after(() => {
    delete globalThis.document;
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  const writes = [];
  const batch = createMessageBatch((thread, changes) => {
    writes.push([thread, changes.get("reply").reduce((message, apply) => apply(message), { content: "" })]);
  });
  const append = (delta) => (message) => ({ ...message, content: message.content + delta });
  batch.enqueue("a", "reply", append("discard"));
  batch.enqueue("b", "reply", append("separate"));
  batch.enqueue("a", "reply", () => ({ content: "new" }));
  batch.enqueue("a", "reply", append(" result"));
  assert.equal(frames.size, 1);
  assert.equal(writes.length, 0);
  frames.get(1)();
  assert.deepEqual(writes, [
    ["a", { content: "new result" }],
    ["b", { content: "separate" }],
  ]);
  batch.enqueue("a", "reply", append("finish"));
  batch.flush();
  assert.equal(frames.size, 0);
  document.hidden = true;
  batch.enqueue("b", "reply", append("hidden"));
  assert.equal(frames.size, 0);
  assert.deepEqual(writes.slice(-2), [
    ["a", { content: "finish" }],
    ["b", { content: "hidden" }],
  ]);
});
