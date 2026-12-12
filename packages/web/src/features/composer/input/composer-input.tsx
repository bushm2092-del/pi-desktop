import { useQuoteWidgets } from "./quote-widget";
import { extensionKeys } from "./extension-keys";
import { history, historyKeymap, insertNewline, standardKeymap } from "@codemirror/commands";
import { Annotation, Compartment, Prec, Transaction } from "@codemirror/state";
import { drawSelection, EditorView, keymap, placeholder as editorPlaceholder } from "@codemirror/view";
import { useLayoutEffect, useRef, type RefObject } from "react";
import { composerClipboardText } from "./composer-document";
import { composerMentions } from "./composer-mentions";
import styles from "./composer-input.module.css";

export function isComposerSendKey(event: KeyboardEvent, sendWithEnter: boolean) {
  return event.key === "Enter" && (sendWithEnter ? !event.shiftKey : event.metaKey || event.ctrlKey);
}
const syncDraft = Annotation.define<boolean>();

export interface ComposerCursor {
  value: string;
  start: number;
  end: number;
  skillStart?: number;
}

interface ComposerInputProps {
  id?: string;
  input: RefObject<EditorView | null>;
  value: string;
  placeholder: string;
  listbox?: string;
  activeOption?: string;
  onChange(value: string): void;
  onCursorChange?(cursor?: ComposerCursor): void;
  onExtensionKey?: (data: string) => Promise<string | null>;
  onKeyDown(event: KeyboardEvent): boolean;
  onPasteImages?(files: File[]): void;
}

function inputAttributes({ id, placeholder, listbox, activeOption, onCursorChange }: ComposerInputProps) {
  const attributes: Record<string, string> = {
    "aria-label": placeholder,
  };
  if (id) attributes.id = id;
  if (onCursorChange) attributes["aria-autocomplete"] = "list";
  if (listbox) attributes["aria-controls"] = listbox;
  if (activeOption) attributes["aria-activedescendant"] = activeOption;
  return EditorView.contentAttributes.of(attributes);
}

export function ComposerInput(props: ComposerInputProps) {
  const { id, input, value, placeholder, listbox, activeOption } = props;
  const { mount, portals } = useQuoteWidgets();
  const host = useRef<HTMLDivElement>(null);
  const current = useRef(props);
  const attributes = useRef(new Compartment()).current;
  const placeholderConfig = useRef(new Compartment()).current;
  useLayoutEffect(() => {
    current.current = props;
  }, [props]);

  useLayoutEffect(() => {
    const mentions = composerMentions(mount);
    const keys = extensionKeys(
      () => current.current.onExtensionKey,
      (event) => current.current.onKeyDown(event),
    );
    const view = new EditorView({
      parent: host.current!,
      doc: current.current.value,
      extensions: [
        EditorView.lineWrapping,
        drawSelection(),
        history(),
        keymap.of([{ key: "Enter", run: insertNewline, shift: insertNewline }, ...standardKeymap, ...historyKeymap]),
        attributes.of(inputAttributes(current.current)),
        placeholderConfig.of(editorPlaceholder(current.current.placeholder)),
        mentions,
        keys.track,
        EditorView.clipboardInputFilter.of(composerClipboardText),
        EditorView.clipboardOutputFilter.of(composerClipboardText),
        Prec.highest(
          EditorView.domEventHandlers({
            paste: (event) => {
              const files = Array.from(event.clipboardData?.files ?? []).filter((file) =>
                file.type.startsWith("image/"),
              );
              if (!files.length || !current.current.onPasteImages) return false;
              event.preventDefault();
              current.current.onPasteImages(files);
              return true;
            },
            keydown: (event, editor) => {
              if (editor.composing || event.isComposing) return false;
              if (event.keyCode === 229) return false;
              if (!current.current.listbox && keys.intercept(event, editor)) return true;
              return current.current.onKeyDown(event);
            },
          }),
        ),
        EditorView.updateListener.of((update) => {
          const external = update.transactions.some((transaction) => transaction.annotation(syncDraft));
          const text = update.state.doc.toString();
          if (update.docChanged && !external) current.current.onChange(text);
          if (update.docChanged || update.selectionSet || update.focusChanged) {
            const { from, to } = update.state.selection.main;
            const skillStart = update.state.field(mentions).skill?.from;
            current.current.onCursorChange?.(
              update.view.hasFocus ? { value: text, start: from, end: to, skillStart } : undefined,
            );
          }
        }),
      ],
    });
    input.current = view;
    return () => {
      input.current = null;
      view.destroy();
    };
  }, [input, attributes, placeholderConfig, mount]);

  useLayoutEffect(() => {
    input.current?.dispatch({ effects: attributes.reconfigure(inputAttributes(current.current)) });
  }, [input, attributes, id, placeholder, listbox, activeOption]);

  useLayoutEffect(() => {
    input.current?.dispatch({ effects: placeholderConfig.reconfigure(editorPlaceholder(placeholder)) });
  }, [input, placeholderConfig, placeholder]);

  useLayoutEffect(() => {
    const view = input.current!;
    const next = view.state.toText(value);
    if (next.eq(view.state.doc)) return;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: next },
      annotations: [syncDraft.of(true), Transaction.addToHistory.of(false)],
    });
  }, [input, value]);

  return (
    <div className={`${styles.input} text-size-chat`}>
      <div ref={host} />
      {Array.from(portals.values())}
    </div>
  );
}
