import assert from "node:assert/strict";
import { test } from "node:test";
import { createStore } from "zustand/vanilla";
import { createWorkspaceNavigation } from "../src/features/workspace/navigation.ts";

test("board navigation preserves real session ids and survives thread list refreshes", () => {
  const store = createStore(createWorkspaceNavigation);
  const { openThread, openBoard, goBack, goForward, goHome, retainThreads } = store.getState();
  const view = () => [store.getState().boardOpen, store.getState().activeThreadId];
  openThread("first");
  openBoard();
  openBoard();
  assert.deepEqual(view(), [true, null]);
  openThread("second");
  retainThreads(new Set(["first", "second"]));
  goBack();
  assert.deepEqual(view(), [true, null]);
  goBack();
  assert.deepEqual(view(), [false, "first"]);
  goForward();
  goForward();
  assert.deepEqual(view(), [false, "second"]);
  retainThreads(new Set(["first"]));
  assert.deepEqual(view(), [false, null]);
  goBack();
  assert.deepEqual(view(), [true, null]);
  goHome();
  assert.deepEqual(view(), [false, null]);
});
