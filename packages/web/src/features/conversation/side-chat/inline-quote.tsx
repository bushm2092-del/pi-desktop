import type { ConversationQuote } from "@pi-desktop/protocol";
import { ConversationQuoteIcon } from "@pi-desktop/ui/components/icons";
import { Popover, PopoverAnchor, PopoverContent } from "@pi-desktop/ui/components/popover";
import { useEffect, useRef, useState } from "react";
import { showQuoteSource } from "./quote-navigation";
import styles from "./inline-quote.module.css";

export function InlineQuote({ quote }: { quote: ConversationQuote }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => cancel, []);
  function schedule(next: boolean) {
    cancel();
    timer.current = window.setTimeout(() => setOpen(next), next ? 250 : 150);
  }
  function change(next: boolean) {
    cancel();
    setOpen(next);
  }
  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverAnchor asChild>
        <span
          data-reference-kind="quote"
          className={styles.quote}
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse") schedule(true);
          }}
          onPointerLeave={() => schedule(false)}
          onBlur={() => schedule(false)}
        >
          <button
            type="button"
            className={styles.source}
            aria-haspopup="dialog"
            aria-expanded={open}
            onMouseDown={(event) => event.preventDefault()}
            onFocus={() => change(true)}
            onClick={() => {
              if (!quote.entryId) return change(!open);
              change(false);
              showQuoteSource(quote);
            }}
          >
            <ConversationQuoteIcon />
            <span className="truncate">{quote.text.replace(/\s+/gu, " ").trim()}</span>
          </button>
        </span>
      </PopoverAnchor>
      <PopoverContent
        side="top"
        sideOffset={8}
        align="start"
        collisionPadding={12}
        aria-label={quote.title}
        className="w-[min(20rem,calc(100vw-2rem))] gap-2 p-3 text-sm"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onPointerEnter={cancel}
        onPointerLeave={() => schedule(false)}
        onFocus={cancel}
        onBlur={() => schedule(false)}
      >
        <div className="truncate font-medium text-secondary">{quote.title}</div>
        <div
          tabIndex={0}
          className="max-h-[min(32vh,16rem)] select-text overflow-y-auto overscroll-contain whitespace-pre-wrap [overflow-wrap:anywhere]"
        >
          {quote.text}
        </div>
      </PopoverContent>
    </Popover>
  );
}
