import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";
import { browserDispatchTool, browserInstructions } from "./index.js";
import { browserHelp, browserSignatures } from "./script-help.js";
import { browserScriptApi } from "./script-api.js";

/** Install the browser bindings inside Pi's sandbox while keeping its cancellation and nested call tracking. */
export function withBrowserCodeMode(install: ExtensionFactory): ExtensionFactory {
  return (pi) =>
    install({
      ...pi,
      registerTool(tool) {
        pi.registerTool({
          ...tool,
          prepareLoadout(loadout) {
            const changes = tool.prepareLoadout?.({
              ...loadout,
              callable: loadout.callable.filter((entry) => entry.name !== browserDispatchTool),
            });
            return {
              ...changes,
              hiddenDeclarations: [...(changes?.hiddenDeclarations ?? []), browserDispatchTool],
              descriptions: {
                ...changes?.descriptions,
                codemode: [
                  changes?.descriptions?.codemode ?? tool.description,
                  browserInstructions,
                  ...browserSignatures,
                ].join("\n"),
              },
            };
          },
          async execute(id, args, signal, update, context) {
            return tool.execute(
              id,
              { ...args, code: browserHelp + browserScriptApi + "\n" + args.code },
              signal,
              update,
              context,
            );
          },
        });
      },
    });
}
