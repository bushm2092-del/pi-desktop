import { Kbd } from "@pi-desktop/ui/components/kbd";
import { Example } from "@ui-docs/example";

export default function KbdExample() {
  return (
    <Example>
      <div className="flex items-center gap-1">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </div>
    </Example>
  );
}
