import { createCodemodeExtension, type ExtensionFactory } from "@earendil-works/pi-coding-agent";
import type { BuiltinPlugin } from "../plugin.js";

export function createCodeModePlugin(
  wrap?: (extension: ExtensionFactory) => ExtensionFactory,
): BuiltinPlugin {
  const extension = createCodemodeExtension({ mode: "on", models: false });
  return { extension: wrap ? wrap(extension) : extension, tools: ["codemode"] };
}
