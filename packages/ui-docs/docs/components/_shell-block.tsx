import { ShellBlock } from "@pi-desktop/ui/components/shell-block";
import { Example } from "@ui-docs/example";

export default function ShellBlockExample() {
  return (
    <Example>
      <ShellBlock
        command="pnpm --filter @pi-desktop/core add @earendil-works/pi-ai@1.6.0 --save-exact"
        output={"Progress: resolved 1, reused 0, downloaded 0, added 0\nDone in 1.6s using pnpm v11.1.12"}
      />
    </Example>
  );
}
