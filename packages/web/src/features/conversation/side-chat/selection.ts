import { useEffect, useState, type RefObject } from "react";
import { maxConversationQuoteLength } from "@pi-desktop/protocol";

export interface ConversationSelection {
  text: string;
  role: "user" | "assistant" | "mixed";
  entryId?: string;
  left: number;
  top: number;
}

export function readConversationSelection(root: HTMLElement | null): ConversationSelection | null {
  const selection = window.getSelection();
  if (!root || !selection?.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  const text = selection.toString().trim();
  const messageAt = (node: Node) =>
    (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>(
      "[data-conversation-selection-message]",
    );
  const start = messageAt(range.startContainer);
  const message = messageAt(range.endContainer);
  if (
    !text ||
    text.length > maxConversationQuoteLength ||
    !message ||
    !root.contains(message) ||
    !start ||
    !root.contains(range.startContainer)
  )
    return null;
  const role = start === message ? message.dataset.conversationSelectionMessage : "mixed";
  if (role !== "user" && role !== "assistant" && role !== "mixed") return null;
  const viewport = root.getBoundingClientRect();
  const first = [...range.getClientRects()].find(
    (rect) =>
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom > viewport.top &&
      rect.top < viewport.bottom &&
      rect.right > viewport.left &&
      rect.left < viewport.right,
  );
  if (!first) return null;
  return {
    text,
    role,
    entryId: message.dataset.entryId || undefined,
    left: (Math.max(first.left, viewport.left) + Math.min(first.right, viewport.right)) / 2,
    top: Math.max(first.top, viewport.top),
  };
}

export function useConversationSelection(viewport: RefObject<HTMLDivElement | null>) {
  const [selection, setSelection] = useState<ConversationSelection | null>(null);
  useEffect(() => {
    let dragging = false;
    const clear = () => setSelection(null);
    const refresh = () => !dragging && setSelection(readConversationSelection(viewport.current));
    const start = (event: PointerEvent) => {
      if (event.button !== 0 || (event.target as Element | null)?.closest("[data-selection-actions]")) return;
      dragging = true;
      clear();
    };
    const finish = () => {
      dragging = false;
      refresh();
    };
    const element = viewport.current;
    document.addEventListener("selectionchange", refresh);
    document.addEventListener("pointerdown", start);
    document.addEventListener("pointerup", finish);
    document.addEventListener("pointercancel", finish);
    window.addEventListener("resize", clear);
    element?.addEventListener("scroll", clear);
    return () => {
      document.removeEventListener("selectionchange", refresh);
      document.removeEventListener("pointerdown", start);
      document.removeEventListener("pointerup", finish);
      document.removeEventListener("pointercancel", finish);
      window.removeEventListener("resize", clear);
      element?.removeEventListener("scroll", clear);
    };
  }, [viewport]);
  return selection;
}
