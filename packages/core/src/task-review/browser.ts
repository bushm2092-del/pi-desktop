import type { BrowserAutomation, BrowserToolCall, BrowserToolResult, Message } from "@pi-desktop/protocol";
import { z } from "zod";
import { reviewTool } from "./tools.js";

function response(result: BrowserToolResult) {
  const first = result.content[0];
  if (first?.type !== "text") throw new Error("Missing browser response");
  return JSON.parse(first.text);
}

function taskURLs(messages: Message[], criteria: string) {
  const urls = new Set<string>();
  function collect(text: string, localOnly: boolean) {
    for (const [raw] of text.matchAll(/https?:\/\/[^\s"'<>\x60，。]+/g)) {
      const href = raw.replace(/[),.;\]}]+$/, "");
      if (!URL.canParse(href)) continue;
      const url = new URL(href);
      if (url.username || url.password || url.href.length > 2048) continue;
      if (localOnly && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) continue;
      urls.add(url.href);
    }
  }
  collect(criteria, false);
  for (const m of messages) {
    if (m.role === "user") collect(m.content, false);
    for (const tool of m.tools ?? []) if (tool.output) collect(tool.output, true);
  }
  return [...urls].slice(-16);
}

// The model never chooses a workspace, tab ID, script or CDP command.
export function reviewBrowser(
  id: string,
  run: BrowserAutomation,
  messages: Message[],
  criteria: string,
  vision: boolean,
) {
  const urls = taskURLs(messages, criteria);
  let workspace: Promise<string> | undefined;
  let page: { tabId: string; origin: string } | undefined;
  const call = (operation: BrowserToolCall, signal: AbortSignal) => run(id, operation, signal);
  const empty = z.strictObject({});
  const element = z.strictObject({ target: z.string().regex(/^(?:@\d+|(?:f\d+)?e\d+)$/) });
  async function current(signal: AbortSignal) {
    if (!page || !workspace) throw new Error("Open a task URL first");
    const tabs = z
      .array(z.object({ tabId: z.string(), url: z.string() }))
      .parse(
        response(
          await call(
            { name: "browser_space_control", args: { browserId: await workspace, action: { type: "tabs" } } },
            signal,
          ),
        ),
      );
    const tab = tabs.find((t) => t.tabId === page?.tabId);
    if (!tab || new URL(tab.url).origin !== page.origin) throw new Error("Page left the review origin");
    return tab.tabId;
  }
  const tools = urls.length
    ? [
        reviewTool(
          "browser_open_tab",
          "Open an authorized task URL in a fresh review tab. Subsequent tools use the last opened page.",
          z.strictObject({ url: z.enum(urls) }),
          async ({ url }, signal) => {
            workspace ??= call({ name: "browser_create_workspace", args: { name: "Review" } }, signal).then(
              (r) => z.object({ browserId: z.string() }).parse(response(r)).browserId,
            );
            const result = await call(
              { name: "browser_open_tab", args: { browserId: await workspace, url } },
              signal,
            );
            const { tabId } = z.object({ tabId: z.string() }).parse(response(result));
            page = { tabId, origin: new URL(url).origin };
            await current(signal);
            return "Opened " + url;
          },
        ),
        reviewTool(
          "browser_snapshot",
          "Read accessibility tree with element references.",
          empty,
          async (_, signal) =>
            call({ name: "browser_snapshot", args: { tabId: await current(signal) } }, signal),
        ),
        reviewTool(
          "browser_layout",
          "Measure an element's bounding box and computed styles by snapshot reference.",
          element,
          async ({ target }, signal) =>
            call(
              {
                name: "browser_evaluate",
                args: {
                  tabId: await current(signal),
                  target,
                  function: `el => {const s=getComputedStyle(el);return {rect:el.getBoundingClientRect().toJSON(),display:s.display,color:s.color,padding:s.padding,margin:s.margin,font:s.font,background:s.backgroundColor}}`,
                },
              },
              signal,
            ),
        ),
        reviewTool("browser_hover", "Hover over a referenced element.", element, async ({ target }, signal) =>
          call({ name: "browser_hover", args: { tabId: await current(signal), target } }, signal),
        ),
        reviewTool(
          "browser_expand",
          "Expand a collapsed UI disclosure by snapshot reference.",
          element,
          async ({ target }, signal) =>
            call(
              {
                name: "browser_evaluate",
                args: {
                  tabId: await current(signal),
                  target,
                  function: `el => {if(el.matches('details:not([open]) > summary,[aria-expanded="false"]:not(a):not([type=submit])') && !el.closest('form')){el.click();return "expanded"}return "not a disclosure"}`,
                },
              },
              signal,
            ),
        ),
        ...(vision
          ? [
              reviewTool(
                "browser_screenshot",
                "Inspect a screenshot of the current review page.",
                empty,
                async (_, signal) =>
                  call({ name: "browser_screenshot", args: { tabId: await current(signal) } }, signal),
              ),
            ]
          : []),
      ]
    : [];
  return {
    tools,
    async close() {
      if (!workspace) return;
      const browserId = await workspace;
      await call(
        { name: "browser_space_control", args: { browserId, action: { type: "finish", keep: [] } } },
        AbortSignal.timeout(5000),
      );
    },
  };
}
