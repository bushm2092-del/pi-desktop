import assert from "node:assert/strict";
import { test } from "node:test";
import { websitePreviews } from "../src/features/conversation/website-previews.ts";

test("collects web links in reply order and deduplicates referenced and bare URLs", () => {
  const text = "[百度首页][home] 或 https://www.baidu.com/ 。\n\n[本地预览](http://localhost:53195/a_(b))\n\n[home]: https://www.baidu.com";
  assert.deepEqual(websitePreviews(text), [
    { url: "https://www.baidu.com/", title: "百度首页" },
    { url: "http://localhost:53195/a_(b)", title: "本地预览" },
  ]);
});

test("ignores code, images and non-web targets and trims prose punctuation", () => {
  const text = "`https://code.test` ![image](https://image.test) [file](file:///tmp/x)\n\n~~~js\nhttps://fenced.test\n~~~\n\nhttps://example.org/help。";
  assert.deepEqual(websitePreviews(text), [{ url: "https://example.org/help", title: "example.org" }]);
});
