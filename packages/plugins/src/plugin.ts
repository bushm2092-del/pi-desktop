import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";

export interface BuiltinPlugin {
  extension: ExtensionFactory;
  tools: readonly string[];
}
