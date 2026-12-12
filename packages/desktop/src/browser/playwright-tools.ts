import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createConnection } from "@playwright/mcp";
import type { BrowserToolCall, BrowserToolResult } from "@pi-desktop/protocol";
import type { WebContents } from "electron";
import { chromium, errors } from "playwright";
import { runPageOperation, type PageOperation } from "./page-operation.js";
import { GuestTransport, type FocusGuest, type MouseReport } from "./guest-transport.js";

export type PlaywrightTools = Awaited<ReturnType<typeof connectPlaywrightTools>>;

export async function connectPlaywrightTools(
  guest: WebContents,
  signal: AbortSignal,
  focusGuest: FocusGuest,
  reportMouse: MouseReport,
) {
  const transport = new GuestTransport(guest, focusGuest, reportMouse);
  const outputDir = await mkdtemp(join(tmpdir(), "pi-browser-"));
  const client = new Client({ name: "pi-desktop-browser", version: "1.0.0" });
  let server: Awaited<ReturnType<typeof createConnection>> | undefined;
  let closing: Promise<void> | undefined;
  const close = () =>
    (closing ??= (async () => {
      transport.close();
      await Promise.allSettled([client.close(), server?.close()]);
      await rm(outputDir, { recursive: true, force: true });
    })());
  const abort = () => transport.close();
  signal.addEventListener("abort", abort, { once: true });

  try {
    signal.throwIfAborted();
    transport.attach();
    const browser = await chromium.connectOverCDP(transport, { noDefaults: true, timeout: 10_000 });
    const [context, ...others] = browser.contexts();
    if (!context || others.length || context.pages().length !== 1)
      throw new Error("Expected only the authorized browser tab");
    server = await createConnection(
      // vision enables the coordinate-based mouse tools.
      // Tool results stay short: pages are read only through browser_snapshot, never as a file link per action.
      { capabilities: ["core", "vision"], snapshot: { mode: "none" }, outputDir, timeouts: { action: 8_000, navigation: 20_000 } },
      async () => context,
    );
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    signal.throwIfAborted();

    return {
      close,
      async pageOperation(operation: PageOperation, signal: AbortSignal): Promise<BrowserToolResult> {
        const value = await transport.runTool(signal, async () => {
          if (operation.method === "reload") {
            const page = context.pages()[0]!;
            const loaded = page.waitForNavigation({ waitUntil: operation.waitUntil ?? "load", timeout: operation.timeout ?? 15_000 });
            guest.reload();
            await loaded;
            return null;
          }
          if (operation.method === "events") return transport.takeEvents();
          if (operation.method === "cdp") {
            const deadline = AbortSignal.timeout(operation.timeout ?? 15_000);
            return new Promise((resolve, reject) => {
              const timeout = () => reject(deadline.reason);
              deadline.addEventListener("abort", timeout, { once: true });
              transport.pageCommand(operation.command, operation.params).then(resolve, reject)
                .finally(() => deadline.removeEventListener("abort", timeout));
            });
          }
          return runPageOperation(context.pages()[0]!, operation, signal);
        });
        return { content: [{ type: "text", text: JSON.stringify(value ?? null) }] };
      },
      async navigate(
        args: Extract<BrowserToolCall, { name: "browser_navigate" }>["args"],
        signal: AbortSignal,
      ): Promise<BrowserToolResult> {
        const page = context.pages()[0]!;
        let committed = false;
        const observe = (frame: ReturnType<typeof page.mainFrame>) => {
          if (frame === page.mainFrame()) committed = true;
        };
        page.on("framenavigated", observe);
        try {
          await transport.runTool(signal, () => page.goto(args.url, {
            timeout: args.timeout ?? 15_000,
            waitUntil: args.waitUntil ?? "load",
            referer: args.referer,
          }));
          return { content: [] };
        } catch (error) {
          signal.throwIfAborted();
          if (!(error instanceof errors.TimeoutError)) throw error;
          if (!committed && !guest.isDestroyed()) guest.stop();
          throw new Error(
            `Navigation timed out waiting for ${args.waitUntil ?? "load"}; committed=${committed}; url=${page.url()}`,
            { cause: error },
          );
        } finally {
          page.off("framenavigated", observe);
        }
      },
      async call(
        name: string,
        args: Record<string, unknown>,
        signal: AbortSignal,
      ): Promise<BrowserToolResult> {
        const result = await transport.runTool(signal, () =>
          client.callTool({ name, arguments: args }, undefined, { signal, timeout: 45_000 }),
        );
        const blocks = Array.isArray(result.content) ? result.content : [];
        const content: BrowserToolResult["content"] = [];
        for (const block of blocks) {
          if (block.type === "text" && typeof block.text === "string")
            content.push({ type: "text", text: block.text });
          if (
            block.type === "image" &&
            typeof block.data === "string" &&
            typeof block.mimeType === "string"
          ) {
            content.push({ type: "image", data: block.data, mimeType: block.mimeType });
          }
        }
        if (result.isError)
          throw new Error(
            content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("\n") ||
              "Browser operation failed",
          );
        return { content };
      },
    };
  } catch (error) {
    await close();
    throw error;
  } finally {
    signal.removeEventListener("abort", abort);
  }
}
