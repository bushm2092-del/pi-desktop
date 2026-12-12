import assert from "node:assert/strict";
import { test } from "node:test";
import { groupBrowserSpaces } from "../src/features/right-panel/browser/spaces/group-spaces.ts";

function browser(id, space, viewOrder) {
  return { kind: "browser", id, space: space ?? { id, kind: "local" }, viewOrder };
}

test("groups individual browser tabs and agent spaces by source project and session", () => {
  const projects = [{ id: "project", name: "Research" }];
  const threads = [
    { id: "first", projectId: "project", updatedAt: 1 },
    { id: "second", projectId: "project", updatedAt: 2 },
    { id: "personal", projectId: null, updatedAt: 3 },
  ];
  const panels = new Map([
    [
      "first",
      {
        activeTabId: "agent-newer",
        tabs: [
          browser("personal-first"),
          browser("personal-first-other"),
          browser("agent-older", { id: "agent-space", kind: "managed" }, 1),
          browser("agent-newer", { id: "agent-space", kind: "managed" }, 2),
        ],
      },
    ],
    ["second", { activeTabId: "personal-second", tabs: [browser("personal-second")] }],
    ["personal", { tabs: [browser("personal-chat")] }],
    [null, { tabs: [browser("home-tab")] }],
    ["empty", { tabs: [{ kind: "terminal" }] }],
  ]);
  const states = new Map([["agent-space", { name: "Investigate", tabId: "agent-older" }]]);
  const { groups, count } = groupBrowserSpaces(panels, states, threads, projects, "first");

  assert.equal(count, 6);
  assert.deepEqual(
    groups.map(({ key, sessions }) => [key, sessions.map(({ id }) => id)]),
    [
      ["project:project", ["first", "second"]],
      ["unassigned", ["personal", null]],
    ],
  );
  const [firstPage, secondPage, agentSpace] = groups[0].sessions[0].spaces;
  assert.equal(firstPage.page.id, "personal-first");
  assert.equal(secondPage.page.id, "personal-first-other");
  assert.equal(agentSpace.page.id, "agent-newer");
  assert.equal(agentSpace.pageCount, 2);
  assert.equal(agentSpace.state.name, "Investigate");
  assert.equal(agentSpace.selected, true);
  assert.equal(groups[0].sessions[1].spaces[0].selected, false);
});

test("keeps locally added tabs in their space after the first tab was closed", () => {
  const space = { id: "closed-first-tab", kind: "local" };
  const panels = new Map([
    [null, { tabs: [browser("second-tab", space, 1), browser("third-tab", space, 2), browser("different-space")] }],
  ]);
  const { groups, count } = groupBrowserSpaces(panels, new Map(), [], [], null);
  assert.equal(count, 2);
  const [first, second] = groups[0].sessions[0].spaces;
  assert.equal(first.id, space.id);
  assert.equal(first.page.id, "third-tab");
  assert.equal(first.pageCount, 2);
  assert.equal(second.pageCount, 1);
});

test("keeps open browser spaces accessible when their session metadata is unavailable", () => {
  const panels = new Map([["missing", { tabs: [browser("tab")] }]]);
  const { groups } = groupBrowserSpaces(panels, new Map(), [], [], null);
  assert.equal(groups[0].knownUnassigned, false);
  assert.equal(groups[0].sessions[0].id, "missing");
});
