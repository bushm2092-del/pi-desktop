import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { ArrowDown, Ellipsis } from "lucide-react";
import type { MouseEventHandler } from "react";

export function ScrollToBottomButton({ running, onClick }: { running: boolean; onClick: MouseEventHandler<HTMLButtonElement> }) {
  const { t } = useLingui();
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--thread-composer-overlap)+--spacing(4))] z-30 flex justify-center print:hidden">
      <Button
        variant="outline"
        radius="full"
        uniform={!running}
        iconSize="lg"
        aria-label={t`Scroll to bottom`}
        className="pointer-events-auto bg-surface px-2 text-secondary shadow-md"
        onClick={onClick}
      >
        {running ? <Ellipsis aria-hidden="true" fill="currentColor" /> : <ArrowDown aria-hidden="true" />}
      </Button>
    </div>
  );
}
