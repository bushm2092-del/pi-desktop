import assert from "node:assert/strict";
import { test } from "node:test";
import { markdownFileTarget, normalizeMarkdownFileHref } from "../../ui/src/components/markdown/file-link.ts";

test("parses local Markdown destinations and preserves their source position", () => {
  assert.deepEqual(markdownFileTarget("src/main.ts#L4C5-L8C2"), {
    path: "src/main.ts",
    location: { line: 4, column: 5 },
  });
  assert.deepEqual(markdownFileTarget("file:///workspace/hello%20world.ts:63:2"), {
    path: "/workspace/hello world.ts",
    location: { line: 63, column: 2 },
  });
  assert.deepEqual(markdownFileTarget("file://localhost/C:/workspace/README.md#L1"), {
    path: "C:/workspace/README.md",
    location: { line: 1 },
  });
  assert.deepEqual(markdownFileTarget("../doc/guide.md#heading"), { path: "../doc/guide.md" });
  assert.deepEqual(markdownFileTarget("./Makefile"), { path: "./Makefile" });
  assert.deepEqual(markdownFileTarget("README.md:4"), { path: "README.md", location: { line: 4 } });
  assert.deepEqual(markdownFileTarget("C:/workspace/README.md:4:2"), {
    path: "C:/workspace/README.md",
    location: { line: 4, column: 2 },
  });
  assert.equal(normalizeMarkdownFileHref("README.md:4"), "./README.md:4");
});

test("does not turn external links, ambiguous links or invalid locations into file targets", () => {
  for (const href of [
    "https://github.com/org/project/blob/main/src/index.ts#L4",
    "mailto:name@example.org",
    "javascript:alert(1)",
    "//example.org/files/index.ts",
    "file://server/share/index.ts",
    "#L4",
    "README",
    "file:///tmp/bad%00name",
    "file:///tmp/bad%2",
    "src/main.ts#L0",
    "src/main.ts:4:0",
  ]) assert.equal(markdownFileTarget(href), undefined, href);
});
