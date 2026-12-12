import { CollapsibleRow } from "@pi-desktop/ui/components/collapsible-row";
import { Example } from "@ui-docs/example";

export default function CollapsibleRowExample() {
  return (
    <Example>
      <CollapsibleRow label="用时 1分钟 1秒">
        <p className="py-2 text-secondary">折叠内容</p>
      </CollapsibleRow>
    </Example>
  );
}
