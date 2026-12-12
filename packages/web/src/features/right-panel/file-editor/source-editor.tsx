import { indentWithTab } from "@codemirror/commands";
import { useLingui } from "@lingui/react/macro";
import { HighlightStyle, LanguageDescription, syntaxHighlighting } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { Annotation, Compartment, EditorState, Prec, Transaction } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { FileLocation } from "@pi-desktop/protocol";
import { toast } from "@pi-desktop/ui/components/toast";
import { minimalSetup } from "codemirror";
import { useLayoutEffect, useRef } from "react";
import { isMarkdownFile } from "./file-kind";
import css from "./file-editor.module.css";

const replaceFromDisk = Annotation.define<boolean>();
const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.operatorKeyword, tags.modifier], class: "hljs-keyword" },
  { tag: [tags.string, tags.regexp, tags.special(tags.string)], class: "hljs-string" },
  { tag: [tags.number, tags.bool, tags.null, tags.atom], class: "hljs-literal" },
  { tag: [tags.comment, tags.quote], class: "hljs-comment" },
  { tag: [tags.typeName, tags.function(tags.variableName)], class: "hljs-title" },
  { tag: [tags.propertyName, tags.attributeName, tags.tagName], class: "hljs-attr" },
  { tag: tags.heading, class: "hljs-section" },
]);
const editMode = (editable: boolean) => [
  EditorState.readOnly.of(!editable),
  EditorView.editable.of(editable),
  editable ? keymap.of([indentWithTab]) : [],
];
const lineBreak = (text: string) => text.match(/\r\n|\r|\n/u)?.[0];

export default function SourceEditor({
  title,
  value,
  editable,
  wrap,
  location,
  onChange,
  onSave,
}: {
  title: string;
  value: string;
  editable: boolean;
  wrap: boolean;
  location?: FileLocation;
  onChange(content: string): void;
  onSave(): void;
}) {
  const { t } = useLingui();
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);
  const lastLocation = useRef<{ editor: EditorView; target: FileLocation }>(null);
  const separator = useRef("\n");
  const language = useRef(new Compartment()).current;
  const mode = useRef(new Compartment()).current;
  const wrapping = useRef(new Compartment()).current;
  const callbacks = useRef({ onChange, onSave, value });
  useLayoutEffect(() => {
    callbacks.current = { onChange, onSave, value };
  }, [onChange, onSave, value]);

  useLayoutEffect(() => {
    const initial = callbacks.current.value;
    separator.current = lineBreak(initial) ?? "\n";
    const editor = new EditorView({
      parent: host.current!,
      doc: initial,
      extensions: [
        minimalSetup,
        lineNumbers(),
        syntaxHighlighting(highlight),
        EditorView.contentAttributes.of({ "aria-label": title, spellcheck: "false", tabindex: "0" }),
        language.of([]),
        mode.of(editMode(false)),
        wrapping.of([]),
        Prec.high(
          keymap.of([
            {
              key: "Mod-s",
              run: () => {
                callbacks.current.onSave();
                return true;
              },
            },
          ]),
        ),
        EditorView.updateListener.of((update) => {
          if (!update.docChanged || update.transactions.some((entry) => entry.annotation(replaceFromDisk)))
            return;
          callbacks.current.onChange(update.state.doc.toString().replaceAll("\n", separator.current));
        }),
      ],
    });
    view.current = editor;
    const format = isMarkdownFile(title)
      ? LanguageDescription.matchLanguageName(languages, "Markdown")
      : LanguageDescription.matchFilename(languages, title);
    let disposed = false;
    void format
      ?.load()
      .then((support) => {
        if (!disposed) editor.dispatch({ effects: language.reconfigure(support) });
      })
      .catch(() => {
        /* Text stays usable if a language chunk fails to load. */
      });
    return () => {
      disposed = true;
      view.current = null;
      editor.destroy();
    };
  }, [language, mode, title, wrapping]);

  useLayoutEffect(() => {
    const editor = view.current!;
    editor.dispatch({ effects: mode.reconfigure(editMode(editable)) });
  }, [editable, mode, title]);

  useLayoutEffect(() => {
    view.current?.dispatch({ effects: wrapping.reconfigure(wrap ? EditorView.lineWrapping : []) });
  }, [title, wrap, wrapping]);

  useLayoutEffect(() => {
    const editor = view.current!;
    separator.current = lineBreak(value) ?? separator.current;
    const text = editor.state.toText(value);
    if (text.eq(editor.state.doc)) return;
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: text },
      annotations: [replaceFromDisk.of(true), Transaction.addToHistory.of(false)],
    });
  }, [title, value]);

  useLayoutEffect(() => {
    if (!location) return;
    const editor = view.current!;
    if (lastLocation.current?.editor === editor && lastLocation.current.target === location) return;
    lastLocation.current = { editor, target: location };
    const { line, column } = location;
    if (line > editor.state.doc.lines) {
      toast.error(t`Line ${line} is not available in the current file view.`);
      return;
    }
    const range = editor.state.doc.line(line);
    const anchor = Math.min(range.to, range.from + (column ?? 1) - 1);
    editor.dispatch({
      selection: { anchor },
      effects: EditorView.scrollIntoView(anchor, { y: "center" }),
    });
    editor.focus();
  }, [location, t, title]);

  return <div ref={host} className={css.editor} dir="ltr" />;
}
