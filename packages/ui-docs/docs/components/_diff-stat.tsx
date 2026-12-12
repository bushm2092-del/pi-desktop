import { DiffStat } from "@pi-desktop/ui/components/diff-stat";
import { Example } from "@ui-docs/example";

export default function DiffStatExample() {
  return (
    <Example>
      <DiffStat added={1280} removed={42} />
    </Example>
  );
}
