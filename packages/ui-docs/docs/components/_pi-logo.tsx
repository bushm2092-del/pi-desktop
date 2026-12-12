import { PiLogo } from "@pi-desktop/ui/components/pi-logo";
import { Example } from "@ui-docs/example";

export default function PiLogoExample() {
  return (
    <Example>
      <PiLogo aria-label="Pi 小图标" role="img" className="size-5 text-emphasis" />
      <PiLogo aria-label="Pi 中图标" role="img" className="size-8 text-emphasis" />
      <PiLogo aria-label="Pi 大图标" role="img" className="size-12 text-emphasis" />
    </Example>
  );
}
