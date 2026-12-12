import assert from "node:assert/strict";
import { test } from "node:test";
import { objectRegionAt, regionBetween } from "../../ui/src/components/powerpoint-preview/annotation-geometry.ts";

const canvas = { width: 100, height: 100 };

test("clicking text selects the whole frontmost object rather than a point or background", () => {
  const background = { x: 0, y: 0, width: 100, height: 100 };
  const title = { x: 10, y: 30, width: 75, height: 10 };
  const result = objectRegionAt([background, title], canvas, { x: 0.15, y: 0.35 });
  assert.deepEqual([result.x, result.y, result.width, result.height].map(value => Math.round(value * 100)), [10, 30, 75, 10]);
  assert.equal(objectRegionAt([title], canvas, { x: 0.15, y: 0.5 }), undefined);
});

test("rotated object hit-testing follows the shape and clips the highlight to the slide", () => {
  const shape = { x: 0, y: 0, width: 40, height: 20, rotation: 90 };
  const result = objectRegionAt([shape], canvas, { x: 0.2, y: 0.28 });
  assert.equal(result.y, 0);
  assert.equal(Math.round(result.height * 100), 30);
  assert.equal(objectRegionAt([shape], canvas, { x: 0.05, y: 0.12 }), undefined);
});

test("freeform annotation bounds do not depend on the direction of dragging", () => {
  assert.deepEqual(regionBetween({ x: 0.75, y: 0.5 }, { x: 0.25, y: 0.25 }), {
    x: 0.25, y: 0.25, width: 0.5, height: 0.25,
  });
});
