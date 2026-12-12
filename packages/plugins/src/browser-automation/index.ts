import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";
import {
  browserToolCall,
  browserToolDescription,
  browserToolNames,
  browserToolParameters,
  type BrowserAutomation,
} from "@pi-desktop/protocol";
import { Type } from "typebox";
import type { BuiltinPlugin } from "../plugin.js";

// Scripts run by the codemode tool receive this shape, so image blocks can be passed to image().
const outputSchema = Type.Object({
  content: Type.Array(
    Type.Union([
      Type.Object({ type: Type.Literal("text"), text: Type.String() }),
      Type.Object({ type: Type.Literal("image"), data: Type.String(), mimeType: Type.String() }),
    ]),
  ),
});

export const browserInstructions = `Use taskSpace(nameOrId) in codemode scripts. Use help() or help("page.click") to see available signatures. New spaces start with p1.
const task = await taskSpace("review page");
const page = task.page("p1");
await page.goto("https://example.com");
text(await page.snapshot());

Use the @ references from the snapshot with page.click, page.fill, page.focus and page.press.
Reuse task.spaceId in later scripts. Wait for an observable result using waitForSelector or waitForURL.
page.screenshot() returns the absolute path to its PNG. Arm waitForFileChooser() before clicking its trigger.
For a manual step, await task.handOff() and tell the user what to do. After confirmation use takeOverTaskSpace(id).
Finish with task.finish({keep: []}) or keep the result page labels. To resume a kept space use claimTaskSpace(id)
and adopt the tab returned by task.tabs().`;

export const browserDispatchTool = "browser_dispatch";

export function createBrowserAutomationPlugin(
  threadId: string,
  run: BrowserAutomation,
  codeModeEnabled: boolean,
): BuiltinPlugin {
  const extension: ExtensionFactory = (pi) => {
    if (!codeModeEnabled) {
      for (const name of browserToolNames) {
        pi.registerTool({
          name,
          label: name,
          description: browserToolDescription(name),
          parameters: Type.Unsafe<unknown>(browserToolParameters(name)),
          execute: async (_id, args, signal) => {
            const result = await run(threadId, browserToolCall(name, args), signal);
            return { ...result, details: undefined };
          },
        });
      }
      return;
    }
    pi.registerTool({
      name: browserDispatchTool,
      label: "Browser operation",
      description:
        "Internal transport for the browser script API. Use taskSpace(), task methods and page methods in scripts. Call help() for the public API.",
      namespace: { name: "browser", description: "Browser script API", instructions: browserInstructions },
      exposure: "codemode",
      parameters: Type.Object({ operation: Type.String(), args: Type.Record(Type.String(), Type.Unknown()) }),
      outputSchema,
      execute: async (_id, { operation, args }, signal) => {
        const result = await run(threadId, browserToolCall(operation, args), signal);
        return { ...result, structuredContent: { content: result.content }, details: undefined };
      },
    });
  };
  return { extension, tools: codeModeEnabled ? ["browser_*"] : browserToolNames };
}
