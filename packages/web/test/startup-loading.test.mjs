import assert from "node:assert/strict";
import { test } from "node:test";
import { landingSequence } from "../../platform/src/loading/mark.ts";

test("startup starts empty, clears two complete rows and finishes with the Pi badge", () => {
  const blocks = landingSequence();
  assert.equal(Math.min(...blocks.map(block => block.start)), 0);
  const rows = Map.groupBy(blocks.filter(block => block.clear !== undefined), block => block.clear);
  assert.equal(rows.size, 2);
  for (const [time, row] of rows) {
    assert.deepEqual(row.map(block => block.x).sort(), [0, 1, 2, 3, 4, 5]);
    assert.ok(row.every(block => block.end < time && block.y === row[0].y));
  }

  const badge = Array.from({ length: 4 }, () => Array(4).fill(null));
  for (const block of blocks.filter(block => block.clear === undefined)) {
    const row = 3 - block.y + block.falls.length;
    assert.equal(badge[row][block.x - 1], null);
    badge[row][block.x - 1] = block.color;
  }
  const red = "#e58a7a", blue = "#4f8db4", gold = "#eab65d";
  assert.deepEqual(badge, [
    [red, red, red, null],
    [blue, null, red, null],
    [blue, blue, null, gold],
    [blue, null, null, gold],
  ]);
});
