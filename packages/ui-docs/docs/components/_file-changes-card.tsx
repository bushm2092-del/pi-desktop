import { FileChangesCard } from "@pi-desktop/ui/components/file-changes-card";
import { Example } from "@ui-docs/example";

export default function FileChangesCardExample() {
  return (
    <Example>
      <FileChangesCard
        files={[
          { path: "packages/web/src/features/workspace/navigation.ts", added: 69, removed: 0 },
          { path: "packages/web/src/features/shell/app-shell.tsx", added: 10, removed: 5 },
          { path: "packages/web/src/features/threads/queries.ts", added: 0, removed: 3 },
          { path: "packages/core/src/chat/run.ts", added: 1006, removed: 216 },
        ]}
      />
    </Example>
  );
}
