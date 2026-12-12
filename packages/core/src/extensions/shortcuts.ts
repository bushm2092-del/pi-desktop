import type { AgentSession } from "@earendil-works/pi-coding-agent";

type Runner = AgentSession["extensionRunner"];
type Config = Parameters<Runner["getShortcuts"]>[0];

// Pi exposes the keybinding manager only as a type on the public SDK entry.
const sdk = import.meta.resolve("@earendil-works/pi-coding-agent");
export async function extensionShortcuts(runner: Runner) {
  const { KeybindingsManager } = (await import(new URL("core/keybindings.js", sdk).href)) as {
    KeybindingsManager: { create(): { getEffectiveConfig(): Config } };
  };
  return runner.getShortcuts(KeybindingsManager.create().getEffectiveConfig());
}
