import { replaceInput } from "../../composer/input/replace-input";
import { EditorView } from "@codemirror/view";
import { maxConversationQuotes, type ConversationQuote } from "@pi-desktop/protocol";
import { useComposerOptions } from "../../composer/composer-options";
import {
  editorMentions,
  quoteToken,
  readComposerDocument,
  savedComposerDocument,
} from "../../composer/input/composer-document";
import { useWorkspaceStore } from "../../workspace/store";

export function composerView(threadId: string) {
  const input = document.querySelector<HTMLElement>(
    `[data-thread-composer="${CSS.escape(threadId)}"] .cm-content`,
  );
  return input && EditorView.findFromDOM(input);
}

export function initializeSideQuote(threadId: string, projectId: string | null, quote: ConversationQuote) {
  const { references } = readComposerDocument(quoteToken(quote));
  useComposerOptions.getState().setReferences(JSON.stringify([threadId, projectId]), references);
}

export function addQuote(quote: ConversationQuote, destination: string) {
  const view = composerView(destination);
  if (!view) return "unavailable";
  const tokens = editorMentions(view.state.doc.toString());
  if (tokens.filter((token) => token.kind === "quote").length >= maxConversationQuotes) return "full";
  const { from, to } = view.state.selection.main;
  const insert = quoteToken(quote);
  window.getSelection()?.removeAllRanges();
  replaceInput(view, from, to, insert);
  view.focus();
}

export function restoreConversationDraft(threadId: string, projectId: string | null, source: string) {
  const { text, references } = readComposerDocument(savedComposerDocument(source));
  useComposerOptions.getState().setReferences(JSON.stringify([threadId, projectId]), references);
  useWorkspaceStore.getState().setDraft(threadId, text);
}
