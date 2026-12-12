import { useState } from "react";
import { TurnDisclosure } from "@pi-desktop/ui/components/turn-disclosure";
import { Example } from "@ui-docs/example";

export default function TurnDisclosureExample() {
  const [open, setOpen] = useState(true);

  return (
    <Example>
      <TurnDisclosure open={open} onOpenChange={setOpen}>
        用时 19m 17s
      </TurnDisclosure>
    </Example>
  );
}
