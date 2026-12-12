import { DiffView } from "@pi-desktop/ui/components/diff-view";
import { Example } from "@ui-docs/example";

export default function DiffViewExample() {
  return (
    <Example>
      <DiffView
        fileName="methods.ts"
        lines={[
          { kind: "context", lineNumber: 1, text: 'import { z } from "zod";' },
          { kind: "del", lineNumber: 2, text: 'import { messageSchema } from "./entities.js";' },
          {
            kind: "add",
            lineNumber: 2,
            text: 'import { messageSchema, modelSchema } from "./entities.js";',
          },
          { kind: "gap" },
          { kind: "context", lineNumber: 8, text: "export const methods = {" },
          { kind: "add", lineNumber: 9, text: '  "system.initialize": {' },
        ]}
      />
    </Example>
  );
}
