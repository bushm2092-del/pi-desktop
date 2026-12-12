import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import type { BrowserToolCall } from "@pi-desktop/protocol";
import { paste } from "./paste.js";
import type { Page } from "playwright";

export type PageOperation = Extract<BrowserToolCall, { name: "browser_page_operation" }>["args"]["operation"];

function locator(page: Page, selector: string) {
  if (selector.startsWith("loc=css:")) return page.locator(selector.slice(8));
  if (selector.startsWith("loc=role:")) return page.locator("role=" + selector.slice(9));
  if (selector.startsWith("loc=href:"))
    return page.locator("a[href=" + JSON.stringify(selector.slice(9)) + "]");
  return page.locator(/^(?:f\d+)?e\d+$/.test(selector) ? `aria-ref=${selector}` : selector);
}

export async function runPageOperation(
  page: Page,
  op: Exclude<PageOperation, { method: "cdp" | "reload" }>,
  signal: AbortSignal,
) {
  switch (op.method) {
    case "url":
      return page.url();
    case "title":
      return page.title();
    case "screenshot": {
      const path = op.path ?? join(tmpdir(), "pi-browser-screenshots", randomUUID() + ".png");
      if (!isAbsolute(path)) throw new Error("Expected an absolute screenshot path");
      await mkdir(dirname(path), { recursive: true });
      await page.screenshot({
        path,
        type: "png",
        clip: op.clip,
        fullPage: op.fullPage,
        scale: op.raw ? "device" : "css",
      });
      return path;
    }
    case "info":
      return page.evaluate(() => ({
        url: location.href,
        title: document.title,
        w: innerWidth,
        h: innerHeight,
        sx: scrollX,
        sy: scrollY,
        pw: document.documentElement.scrollWidth,
        ph: document.documentElement.scrollHeight,
      }));
    case "evaluate":
    case "waitForFunction": {
      const expression = op.callback
        ? `(${op.expression})(${JSON.stringify(op.argument) ?? "undefined"})`
        : op.expression;
      if (op.method === "evaluate") return page.evaluate(expression);
      const value = await page.waitForFunction(expression, undefined, {
        timeout: op.timeout ?? 15_000,
        polling: op.polling ?? 100,
      });
      await value.dispose();
      return true;
    }
    case "setInputFiles":
      return locator(page, op.selector).setInputFiles(op.paths, { timeout: 15_000 });
    case "fetch":
      return page.evaluate(async ({ url, options }) => {
        const { timeout, ...init } = options;
        const response = await fetch(url, { ...init, signal: AbortSignal.timeout(timeout ?? 15_000) });
        return {
          ok: response.ok,
          status: response.status,
          statusText: response.statusText,
          url: response.url,
          headers: Object.fromEntries(response.headers.entries()),
          body: await response.text(),
        };
      }, op);
    case "waitForURL":
      return page.waitForURL(op.pattern, { timeout: op.timeout ?? 15_000, waitUntil: "commit" });
    case "waitForLoadState":
      return page.waitForLoadState(op.state ?? "load", { timeout: op.timeout ?? 15_000 });
    case "waitForSelector":
      return locator(page, op.selector).waitFor({ state: op.state, timeout: op.timeout ?? 15_000 });
    case "waitForTimeout":
      return page.waitForTimeout(op.milliseconds);
    case "click":
      return locator(page, op.selector).click({ timeout: op.timeout ?? 15_000 });
    case "hover":
      return locator(page, op.selector).hover({ timeout: op.timeout ?? 15_000 });
    case "fill":
      return locator(page, op.selector).fill(op.value, { timeout: op.timeout ?? 15_000 });
    case "dragAndDrop":
      return locator(page, op.selector).dragTo(locator(page, op.destination), {
        timeout: op.timeout ?? 15_000,
      });
    case "focus":
      return locator(page, op.selector).focus({ timeout: op.timeout ?? 15_000 });
    case "press":
      return locator(page, op.selector).press(op.key, { delay: op.delay, timeout: op.timeout ?? 15_000 });
    case "dblclick":
      return locator(page, op.selector).dblclick({
        button: op.button,
        delay: op.delay,
        timeout: op.timeout ?? 15_000,
      });
    case "selectOption":
      return locator(page, op.selector).selectOption(op.values, { timeout: op.timeout ?? 15_000 });
    case "keyboard.down":
      return page.keyboard.down(op.key);
    case "keyboard.up":
      return page.keyboard.up(op.key);
    case "keyboard.press":
      return page.keyboard.press(op.key, { delay: op.delay });
    case "keyboard.paste":
      return paste(page, op.content, signal);
    case "keyboard.type":
      return page.keyboard.type(op.text, { delay: op.delay });
    case "keyboard.insertText":
      return page.keyboard.insertText(op.text);
    case "mouse.down":
      return page.mouse.down({ button: op.button, clickCount: op.clickCount });
    case "mouse.up":
      return page.mouse.up({ button: op.button, clickCount: op.clickCount });
    case "mouse.move":
      return page.mouse.move(op.x, op.y, { steps: op.steps });
  }
}
