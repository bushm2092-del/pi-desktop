import assert from "node:assert/strict";
import { test } from "node:test";
import { groupMessageActivities, splitBlocks } from "../src/features/conversation/message-blocks.ts";

const read = { id: "read", name: "read", path: "config.ts", status: "done", order: 0, offset: 0 };
const reasoning = { text: "Checking the config", order: 1, offset: 0, running: true };
const check = {
  id: "check",
  name: "bash",
  command: "pnpm typecheck",
  status: "preparing",
  order: 2,
  offset: 0,
};

test("the current group follows the newest invocation through completion and intervening reasoning", () => {
  const first = groupMessageActivities(
    splitBlocks({ content: "", tools: [read], reasoning: [reasoning] }),
  )[0];
  assert.equal(first.latestTool, read);
  assert.equal(first.complete, false);

  for (const status of ["preparing", "running", "done"]) {
    const latest = { ...check, status };
    const [group] = groupMessageActivities(
      splitBlocks({ content: "", tools: [read, latest], reasoning: [reasoning] }),
    );
    assert.equal(group.id, first.id);
    assert.equal(group.latestTool, latest);
    assert.equal(group.complete, false);
  }
});

test("reply text and non-tool messages finalize only the preceding tool group", () => {
  const answer = "Typecheck passed.";
  const nextTool = { ...read, id: "next-read", order: 3, offset: answer.length };
  const blocks = splitBlocks({ content: answer, tools: [read, { ...check, status: "done" }, nextTool] });
  const [previous, markdown, current] = groupMessageActivities(blocks);
  assert.equal(previous.complete, true);
  assert.equal(markdown.type, "markdown");
  assert.equal(current.complete, false);
  assert.equal(current.latestTool, nextTool);

  const [completed] = groupMessageActivities(
    splitBlocks({
      content: "",
      tools: [read],
      compactionPoints: [{ id: "compaction", offset: 0, order: 1 }],
    }),
  );
  assert.equal(completed.complete, true);
  assert.equal(groupMessageActivities(blocks, true).at(-1).complete, true);
});
