import { pageOperation } from "./browser-page-operation.js";
import { z } from "zod";

const id = z.string().min(1).max(128);
const workspace = { browserId: id.optional() };
const tab = { tabId: id, pageLabel: id.optional() };
// Playwright's accessibility references include a frame prefix for child documents.
const elementRefPattern = /^(?:f\d+)?e\d+$/;
const elementRef = z
  .string()
  .regex(/^(?:@\d+|(?:f\d+)?e\d+)$/)
  .describe("Exact element reference from the snapshot, including any frame prefix");
// References stay valid for unchanged elements until the tab navigates, so the snapshotId is optional.
const snapshotId = id.describe("Optional: the snapshotId the references were read from; stale ids are rejected");
const target = { snapshotId: snapshotId.optional(), target: elementRef };
// Tools that act on the whole page by default and on one element when a target is given.
const optionalTarget = { snapshotId: snapshotId.optional(), target: elementRef.optional() };
// Viewport coordinates in CSS pixels, as seen in a screenshot of the tab.
const coordinate = z.number().min(0).max(20_000);
const wheelDelta = z.number().min(-20_000).max(20_000);

export function browserSnapshotRefs(snapshot: string) {
  return Array.from(snapshot.matchAll(/\[ref=([^\]\r\n]+)\]/g), ([, ref]) => ref).filter((ref) =>
    elementRefPattern.test(ref),
  );
}
const url = z.url({ protocol: /^https?$/ }).refine((value) => {
  const address = new URL(value);
  return !address.username && !address.password;
}, "URL must not contain credentials");
const text = z.string().max(100_000);
const waitTime = z.number().positive().max(30);

interface ToolOptions<Args> {
  /** Element references the call acts on; they must come from the tab's snapshots. */
  targets?: (args: Args) => string[];
  /** Reads diagnostics only, so the tab's element references stay valid. */
  readOnly?: boolean;
}

function tool<Schema extends z.ZodType>(
  description: string,
  schema: Schema,
  options: ToolOptions<z.output<Schema>> = {},
) {
  return { description, schema, ...options };
}

const single = ({ target }: { target: string }) => [target];
const optional = ({ target }: { target?: string }) => (target ? [target] : []);

const browserTools = {
  browser_page_operation: tool("Run a validated operation on the specified page.", z.strictObject({ ...tab, operation: pageOperation })),
  browser_wait_event: tool("Arm a popup or download wait on a managed page.", z.strictObject({
    ...tab, event: z.enum(["popup","download"]), timeout: z.number().int().positive().max(2_147_483_647).optional(),
  })),
  browser_download: tool("Operate on a download from this page.", z.strictObject({
    ...tab, id, action: z.enum(["failure","path","cancel","delete","saveAs"]), destination: z.string().optional(),
  })),
  browser_wait_file_chooser: tool("Arm a file chooser listener before the triggering action.", z.strictObject({
    ...tab, timeout: z.number().int().positive().max(2_147_483_647).optional(),
  })),
  browser_task_space: tool(
    "Get or create a named task space, or select it by id. New spaces start with p1.",
    z.strictObject({ key: id, profileId: z.literal("pi-embedded-browser").optional() }),
  ),
  browser_list_spaces: tool("List spaces in this conversation.", z.strictObject({})),
  browser_space_control: tool("Manage ownership and managed pages in this space.", z.strictObject({
    browserId: id,
    action: z.discriminatedUnion("type", [
      z.strictObject({ type: z.enum(["handOff", "claim", "takeOver", "tabs"]) }),
      z.strictObject({ type: z.literal("wait"), timeout: z.number().int().positive().max(2_147_483_647).optional(), interval: z.number().positive().optional() }),
      z.strictObject({ type: z.literal("finish"), keep: z.union([z.literal("all"), z.array(id)]) }),
      z.strictObject({ type: z.literal("cdp"), command: z.enum(["Target.getTargets","Target.getTargetInfo","Browser.getVersion"]), params: z.strictObject({targetId: id.optional()}).optional() }),
      z.strictObject({ type: z.literal("release"), label: id }),
      z.strictObject({ type: z.literal("adopt"), tabId: id, as: id.optional() }),
    ]),
  })),
  browser_new_page: tool("Create a blank managed page.", z.strictObject({ browserId: id })),
  browser_create_workspace: tool(
    "Create a group of browser tabs in the current conversation. Returns browserId. Optional: tabs without a browserId join the conversation's default group.",
    z.strictObject({ name: z.string().trim().min(1).max(80).optional() }),
  ),
  browser_open_tab: tool(
    "Open an HTTP(S) page in a desktop browser tab. Returns tabId. Reuse an existing tab with browser_navigate instead of opening one per URL.",
    z.strictObject({ ...workspace, url }),
  ),
  browser_list_tabs: tool(
    "List available browser tabs, their browserId, tabId, title, URL and visibility.",
    z.strictObject(workspace),
  ),
  browser_close_tab: tool("Close the specified browser tab.", z.strictObject(tab)),
  browser_navigate: tool(
    "Navigate the tab and wait for the requested lifecycle state. Defaults to load and 15000 milliseconds.",
    z.strictObject({
      ...tab, url,
      waitUntil: z.enum(["commit", "domcontentloaded", "load", "networkidle"]).optional(),
      timeout: z.number().int().positive().max(2_147_483_647).optional(),
      referer: url.optional(),
    }),
  ),
  browser_navigate_back: tool(
    "Go back to the previous page in the specified browser tab history.",
    z.strictObject(tab),
  ),
  browser_snapshot: tool(
    "Read the specified tab as an accessibility tree and return a snapshotId and element references. Pass target to read one subtree and depth to limit its size.",
    z.strictObject({ ...tab, ...optionalTarget, depth: z.number().int().positive().max(100).optional() }),
    { targets: optional },
  ),
  browser_find: tool(
    "Search the current page snapshot for text or a regular expression. Cheaper than a full snapshot when you only need to locate an element and its reference.",
    z
      .strictObject({
        ...tab,
        text: z.string().min(1).max(2000).optional(),
        regex: z.string().min(1).max(2000).optional(),
        maxResults: z.number().int().positive().max(200).optional(),
      })
      .refine(
        ({ text, regex }) => [text, regex].filter((value) => value !== undefined).length === 1,
        "Provide exactly one of text and regex",
      ),
  ),
  browser_click: tool(
    "Click an element reference from a snapshot of the specified browser tab.",
    z.strictObject({ ...tab, ...target }),
    { targets: single },
  ),
  browser_hover: tool(
    "Hover over a referenced element from a snapshot of the specified browser tab.",
    z.strictObject({ ...tab, ...target }),
    { targets: single },
  ),
  browser_drag: tool(
    "Drag one referenced element onto another from the same tab snapshot.",
    z.strictObject({ ...tab, snapshotId: snapshotId.optional(), startTarget: elementRef, endTarget: elementRef }),
    { targets: ({ startTarget, endTarget }) => [startTarget, endTarget] },
  ),
  browser_type: tool(
    "Enter text into a referenced element; use submit to press Enter.",
    z.strictObject({ ...tab, ...target, text, submit: z.boolean().optional() }),
    { targets: single },
  ),
  browser_fill_form: tool(
    "Fill multiple referenced fields from the same tab snapshot.",
    z.strictObject({
      ...tab,
      snapshotId: snapshotId.optional(),
      fields: z
        .array(
          z.strictObject({
            name: z.string().max(200),
            target: elementRef,
            type: z.enum(["textbox", "checkbox", "radio", "combobox", "slider"]),
            value: text,
          }),
        )
        .min(1)
        .max(50),
    }),
    { targets: ({ fields }) => fields.map((field) => field.target) },
  ),
  browser_select_option: tool(
    "Select one or more option values in a referenced dropdown element.",
    z.strictObject({ ...tab, ...target, values: z.array(z.string().max(2000)).min(1).max(50) }),
    { targets: single },
  ),
  browser_press_key: tool(
    "Press a keyboard key such as Enter, Escape, ArrowDown or a single character.",
    z.strictObject({ ...tab, key: z.string().min(1).max(64) }),
  ),
  browser_handle_dialog: tool(
    "Accept or dismiss the open JavaScript dialog; promptText answers a prompt.",
    z.strictObject({ ...tab, accept: z.boolean(), promptText: text.optional() }),
  ),
  browser_wait_for: tool(
    "Wait for text to appear or disappear, or for a duration in seconds. Prefer waiting for text over a fixed duration.",
    z
      .strictObject({
        ...tab,
        text: z.string().min(1).max(2000).optional(),
        textGone: z.string().min(1).max(2000).optional(),
        time: waitTime.optional(),
      })
      .refine(
        ({ text, textGone, time }) =>
          [text, textGone, time].filter((value) => value !== undefined).length === 1,
        "Provide exactly one of text, textGone, and time (seconds)",
      ),
  ),
  browser_console_messages: tool(
    "Read console messages of the specified browser tab, optionally filtered by level.",
    z.strictObject({
      ...tab,
      level: z.enum(["error", "warning", "info", "debug"]).optional(),
      all: z.boolean().optional(),
    }),
    { readOnly: true },
  ),
  browser_evaluate: tool(
    "Run a JavaScript function in the page, or on a referenced element when target is given. Example: () => document.title",
    z.strictObject({ ...tab, ...optionalTarget, function: text.min(1) }),
    { targets: optional },
  ),
  browser_file_upload: tool(
    "Answer a pending file chooser with absolute local file paths; omit paths to cancel. Click the upload control first.",
    z.strictObject({ ...tab, paths: z.array(z.string().min(1).max(4096)).max(50).optional() }),
  ),
  browser_drop: tool(
    "Drop local files (paths) or MIME-typed data onto a referenced element.",
    z
      .strictObject({
        ...tab,
        ...target,
        paths: z.array(z.string().min(1).max(4096)).min(1).max(50).optional(),
        data: z.record(z.string().min(1).max(200), text).optional(),
      })
      .refine(
        ({ paths, data }) => paths !== undefined || data !== undefined,
        "Provide at least one of paths and data",
      ),
    { targets: single },
  ),
  browser_resize: tool(
    "Resize the viewport of the specified browser tab.",
    z.strictObject({
      ...tab,
      width: z.number().int().min(1).max(10_000),
      height: z.number().int().min(1).max(10_000),
    }),
  ),
  browser_network_requests: tool(
    "List network requests since the last navigation; filter is a URL regexp. Returns numbered requests.",
    z.strictObject({
      ...tab,
      static: z.boolean().optional(),
      filter: z.string().min(1).max(2000).optional(),
      all: z.boolean().optional(),
    }),
    { readOnly: true },
  ),
  browser_network_request: tool(
    "Show headers and body of one request by its number from browser_network_requests.",
    z.strictObject({ ...tab, index: z.number().int().positive(), part: z.string().min(1).max(64).optional() }),
    { readOnly: true },
  ),
  browser_mouse_click_xy: tool(
    "Click at viewport coordinates (CSS pixels) for elements missing from the snapshot.",
    z.strictObject({
      ...tab,
      x: coordinate,
      y: coordinate,
      button: z.enum(["left", "right", "middle"]).optional(),
      clickCount: z.number().int().min(1).max(3).optional(),
      delay: z.number().min(0).max(5000).optional(),
    }),
  ),
  browser_mouse_move_xy: tool(
    "Move the mouse to viewport coordinates (CSS pixels).",
    z.strictObject({ ...tab, x: coordinate, y: coordinate }),
  ),
  browser_mouse_drag_xy: tool(
    "Drag the left mouse button between two viewport coordinates (CSS pixels).",
    z.strictObject({ ...tab, startX: coordinate, startY: coordinate, endX: coordinate, endY: coordinate }),
  ),
  browser_mouse_wheel: tool(
    "Scroll the mouse wheel by deltaX and deltaY pixels.",
    z.strictObject({ ...tab, deltaX: wheelDelta, deltaY: wheelDelta }),
  ),
  browser_screenshot: tool(
    "Capture an image of the specified browser tab, or of one referenced element. Use a snapshot for decisions and a screenshot only for visual confirmation.",
    z.strictObject({ ...tab, ...optionalTarget, fullPage: z.boolean().optional() }),
    { targets: optional },
  ),
  browser_handoff: tool(
    "Hand browser control to the user with a short instruction (login, CAPTCHA, 2FA or another manual step). Waits for the user to return control; then take a fresh snapshot.",
    z.strictObject({ ...workspace, reason: z.string().trim().min(1).max(500) }),
  ),
};

export type BrowserToolName = keyof typeof browserTools;
type BrowserToolArgs<N extends BrowserToolName> = z.output<(typeof browserTools)[N]["schema"]>;
export type BrowserToolCall = {
  [N in BrowserToolName]: { name: N; args: BrowserToolArgs<N> };
}[BrowserToolName];
export const browserToolNames = Object.keys(browserTools) as BrowserToolName[];

export function browserToolDescription(name: BrowserToolName) {
  return browserTools[name].description;
}

export function browserToolParameters(name: BrowserToolName) {
  const { $schema: _, ...parameters } = z.toJSONSchema(browserTools[name].schema, { target: "draft-7" });
  return parameters;
}

export function browserToolCall(name: unknown, args: unknown): BrowserToolCall {
  if (typeof name !== "string" || !Object.hasOwn(browserTools, name)) throw new Error("Unknown browser tool");
  const tool = name as BrowserToolName;
  return { name: tool, args: browserTools[tool].schema.parse(args) } as BrowserToolCall;
}

/** Element references a call acts on; they must come from the tab's snapshots. */
export function browserToolTargets(call: BrowserToolCall): string[] {
  const { targets } = browserTools[call.name] as { targets?: (args: unknown) => string[] };
  return targets?.(call.args) ?? [];
}

/** Whether a call only reads diagnostics, leaving the page and its element references unchanged. */
export function browserToolReadsOnly(name: BrowserToolName) {
  return "readOnly" in browserTools[name];
}

export type BrowserToolResult = {
  content: Array<{ type: "text"; text: string } | { type: "image"; data: string; mimeType: string }>;
};

export type BrowserAutomation = (
  threadId: string,
  call: BrowserToolCall,
  signal?: AbortSignal,
) => Promise<BrowserToolResult>;
