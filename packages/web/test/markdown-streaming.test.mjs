import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server;
let Markdown;
const i18n = setupI18n({ locale: "en", messages: { en: {} } });

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    server: { middlewareMode: true },
    logLevel: "error",
  });
  const entry = fileURLToPath(new URL("../../ui/src/components/markdown/markdown.tsx", import.meta.url));
  ({ Markdown } = await server.ssrLoadModule(`/@fs${entry}`));
});

after(() => server?.close());

function render(text, props = { streaming: true }) {
  return renderToStaticMarkup(createElement(I18nProvider, { i18n }, createElement(Markdown, props, text)));
}

test("live prose fades in and repairs open formatting only for display", () => {
  assert.match(render("这是 **重点"), /<strong\b/);
  assert.match(render("这是 **重点"), /data-sd-animate/);
  assert.match(render("运行 `pnpm"), /data-markdown-copy="inline-code"/);
  assert.doesNotMatch(render("[配置](src/conf"), /<a\b|data-inline-mention-interactive/);
  for (const props of [{ streaming: false }, { streaming: true, variant: "preview" }]) {
    assert.doesNotMatch(render("这是 **重点", props), /<strong\b|data-sd-animate/);
  }
});

test("streaming character fades support default, custom and zero durations", () => {
  assert.match(render("正文"), /--sd-duration:300ms/);
  assert.match(render("正文", { streaming: true, fadeInDurationMs: 350 }), /--sd-duration:350ms/);
  assert.doesNotMatch(render("正文", { streaming: true, fadeInDurationMs: 0 }), /data-sd-animate/);
});

test("Mermaid switches from source to the diagram when its fence closes", () => {
  const open = "```mermaid\ngraph TD\nA --> B";
  assert.match(render(open), /data-code-block="true"/);
  assert.doesNotMatch(render(open), /data-mermaid-render-status/);
  assert.match(render(open + "\n```"), /data-mermaid-render-status/);
  assert.match(render(open, { streaming: false }), /data-mermaid-render-status/);
});
