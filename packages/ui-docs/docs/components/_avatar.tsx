import { Avatar } from "@pi-desktop/ui/components/avatar";
import { Example } from "@ui-docs/example";

export default function AvatarExample() {
  return (
    <Example>
      <Avatar fallback="HH" />
      <Avatar fallback="HH" className="size-8" />
      <Avatar fallback="HH" src="/missing.png" className="size-10" />
    </Example>
  );
}
