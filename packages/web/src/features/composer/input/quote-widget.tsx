import { EditorView, WidgetType } from "@codemirror/view";
import { useCallback, useState, type ReactPortal } from "react";
import { createPortal } from "react-dom";
import { InlineQuote } from "../../conversation/side-chat/inline-quote";
import { decodeQuote } from "./composer-document";

export function useQuoteWidgets() {
  const [portals, setPortals] = useState<Map<HTMLElement, ReactPortal>>(() => new Map());
  const mount = useCallback((host: HTMLElement, portal?: ReactPortal) => {
    setPortals((previous) => {
      const next = new Map(previous);
      if (portal) next.set(host, portal);
      else next.delete(host);
      return next;
    });
  }, []);
  return { portals, mount };
}

// CodeMirror owns the atomic range. React owns its controls and floating preview.
export class QuoteWidget extends WidgetType {
  constructor(
    readonly target: string,
    readonly mount: ReturnType<typeof useQuoteWidgets>["mount"],
  ) {
    super();
  }

  eq(other: QuoteWidget) {
    return other.target === this.target;
  }

  toDOM(view: EditorView) {
    const host = view.dom.ownerDocument.createElement("span");
    this.mount(host, createPortal(<InlineQuote quote={decodeQuote(this.target)} />, host));
    return host;
  }

  destroy(host: HTMLElement) {
    this.mount(host);
  }
}
