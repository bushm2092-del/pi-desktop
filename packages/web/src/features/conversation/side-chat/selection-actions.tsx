import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { createPortal } from "react-dom";
import type { ConversationSelection } from "./selection";

export function SelectionActions({
  selection,
  onAdd,
  onAsk,
}: {
  selection: ConversationSelection;
  onAdd(): void;
  onAsk(): void;
}) {
  const { t } = useLingui();
  return createPortal(
    <div
      data-selection-actions=""
      role="group"
      aria-label={t`Selected text actions`}
      className="fixed z-40 flex max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl bg-(--color-surface-elevated-secondary) shadow-(--shadow-dropdown-overlay) ring-(--color-border-overlay) ring-(length:--dropdown-overlay-ring-width)"
      style={{
        left: `clamp(min(10rem, 50vw), ${selection.left}px, max(50vw, calc(100vw - 10rem)))`,
        top: selection.top < 52 ? selection.top + 24 : selection.top - 6,
        translate: selection.top < 52 ? "-50% 0" : "-50% -100%",
      }}
      onPointerDown={(event) => event.preventDefault()}
    >
      <Button size="sm" className="rounded-none text-default" onClick={onAdd}>{t`Add to conversation`}</Button>
      <span aria-hidden="true" className="w-(--border-width-hairline) shrink-0 bg-border" />
      <Button size="sm" className="rounded-none text-default" onClick={onAsk}>{t`Ask in side chat`}</Button>
    </div>,
    document.body,
  );
}
