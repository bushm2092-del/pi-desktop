import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
export function ShowMoreRow({ onClick }: { onClick: () => void }) {
  const { t } = useLingui();
  return (
    <div
      role="listitem"
      className="flex gap-1 py-1 px-8 after:block after:h-px after:content-[''] last:after:hidden"
    >
      <Button
        className="[--button-font-weight:var(--font-weight-normal)] [--color-text-secondary-ghost:var(--color-text-tertiary)]"
        size="xs"
        opticallyAlign="start"
        onClick={onClick}
      >
        <span className="text-base">{t`Show more`}</span>
      </Button>
    </div>
  );
}
