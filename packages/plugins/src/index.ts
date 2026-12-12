import type { BrowserAutomation } from "@pi-desktop/protocol";
import { withBrowserCodeMode } from "./browser-automation/codemode.js";
import { createBrowserAutomationPlugin } from "./browser-automation/index.js";
import { createCodeModePlugin } from "./codemode/index.js";

export interface BuiltinPluginOptions {
  browser?: { threadId: string; run: BrowserAutomation };
  codeModeEnabled: boolean;
}

export function createBuiltinPlugins(
  { browser, codeModeEnabled }: BuiltinPluginOptions = { codeModeEnabled: false },
) {
  const plugins = browser
    ? [createBrowserAutomationPlugin(browser.threadId, browser.run, codeModeEnabled)]
    : [];
  if (codeModeEnabled) {
    plugins.push(createCodeModePlugin(browser ? withBrowserCodeMode : undefined));
  }
  return {
    extensions: plugins.map(({ extension }) => extension),
    tools: plugins.flatMap(({ tools }) => tools),
  };
}
