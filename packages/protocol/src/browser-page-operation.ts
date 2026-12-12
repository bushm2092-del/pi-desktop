import { z } from "zod";

const timeout = z.number().int().positive().max(2_147_483_647).optional();
const loadState = z.enum(["domcontentloaded", "load", "networkidle"]);
const selector = z.string().min(1).max(4096);
const key = z.string().min(1).max(128);
const text = z.string().max(100_000);
const delay = z.number().int().nonnegative().max(30_000).optional();
const button = z.enum(["left", "right", "middle"]).optional();
const clickCount = z.number().int().positive().max(3).optional();
const coordinate = z.number().min(0).max(20_000);

export const pageOperation = z.discriminatedUnion("method", [
  z.strictObject({ method: z.enum(["url", "title", "info", "events"]) }),
  z.strictObject({
    method: z.literal("cdp"),
    command: z.string().regex(/^[A-Za-z]+\.[A-Za-z]+$/),
    params: z.record(z.string(), z.json()).optional(),
    timeout,
  }),
  z.strictObject({
    method: z.literal("screenshot"),
    path: z.string().optional(),
    fullPage: z.boolean().optional(),
    clip: z
      .strictObject({
        x: coordinate,
        y: coordinate,
        width: z.number().positive(),
        height: z.number().positive(),
      })
      .optional(),
    scale: z.literal("css").optional(),
    raw: z.boolean().optional(),
  }),
  z.strictObject({
    method: z.literal("evaluate"),
    expression: text,
    argument: z.json().optional(),
    callback: z.boolean(),
  }),
  z.strictObject({
    method: z.literal("waitForFunction"),
    expression: text,
    argument: z.json().optional(),
    callback: z.boolean(),
    timeout,
    polling: z.number().positive().optional(),
  }),
  z.strictObject({
    method: z.literal("fetch"),
    url: z.url({ protocol: /^https?$/ }),
    options: z.strictObject({
      timeout,
      method: z.string().optional(),
      body: text.optional(),
      headers: z.record(z.string(), z.string()).optional(),
      credentials: z.enum(["omit", "include", "same-origin"]).optional(),
      mode: z.enum(["cors", "no-cors", "same-origin"]).optional(),
      redirect: z.enum(["follow", "manual", "error"]).optional(),
    }),
  }),
  z.strictObject({ method: z.literal("setInputFiles"), selector, paths: z.union([text, z.array(text)]) }),
  z.strictObject({
    method: z.literal("reload"),
    waitUntil: loadState.or(z.literal("commit")).optional(),
    timeout,
  }),
  z.strictObject({ method: z.literal("waitForURL"), pattern: z.string().min(1), timeout }),
  z.strictObject({ method: z.literal("waitForLoadState"), state: loadState.optional(), timeout }),
  z.strictObject({
    method: z.literal("waitForSelector"),
    selector,
    state: z.enum(["attached", "detached", "visible", "hidden"]).optional(),
    timeout,
  }),
  z.strictObject({
    method: z.literal("waitForTimeout"),
    milliseconds: z.number().int().nonnegative().max(2_147_483_647),
  }),
  z.strictObject({ method: z.enum(["click", "hover"]), selector, timeout }),
  z.strictObject({ method: z.literal("fill"), selector, value: text, timeout }),
  z.strictObject({ method: z.literal("dragAndDrop"), selector, destination: selector, timeout }),
  z.strictObject({ method: z.literal("focus"), selector, timeout }),
  z.strictObject({ method: z.literal("press"), selector, key, delay, timeout }),
  z.strictObject({ method: z.literal("dblclick"), selector, button, delay, timeout }),
  z.strictObject({
    method: z.literal("selectOption"),
    selector,
    values: z.union([text, z.array(text), z.strictObject({ label: text })]),
    timeout,
  }),
  z.strictObject({ method: z.enum(["keyboard.down", "keyboard.up"]), key }),
  z.strictObject({ method: z.literal("keyboard.press"), key, delay }),
  z.strictObject({
    method: z.literal("keyboard.paste"),
    content: z.union([text, z.strictObject({ text, html: text.optional() })]),
  }),
  z.strictObject({ method: z.literal("keyboard.type"), text, delay }),
  z.strictObject({ method: z.literal("keyboard.insertText"), text }),
  z.strictObject({ method: z.enum(["mouse.down", "mouse.up"]), button, clickCount }),
  z.strictObject({
    method: z.literal("mouse.move"),
    x: coordinate,
    y: coordinate,
    steps: z.number().int().positive().max(1000).optional(),
  }),
]);
