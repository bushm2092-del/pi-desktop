import { QuoteWidget, type useQuoteWidgets } from "./quote-widget";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StateField, type SelectionRange } from "@codemirror/state";
import { Decoration, EditorView, WidgetType, type DecorationSet } from "@codemirror/view";
import { ChatReference, referenceAppearance } from "@/components/chat-reference";
import { parsePromptMentions, type PromptMentionRange } from "@pi-desktop/protocol";
import { editorMentions, maskEditorMentions } from "./composer-document";

type SkillMention = PromptMentionRange;

interface Mentions {
  ranges: DecorationSet;
  skill?: SkillMention;
  editingSkill: boolean;
}

class MentionWidget extends WidgetType {
  constructor(readonly reference: ComponentProps<typeof ChatReference>) {
    super();
  }

  eq(other: MentionWidget) {
    return this.reference.kind === other.reference.kind && this.reference.title === other.reference.title;
  }

  toDOM(view: EditorView) {
    const range = view.dom.ownerDocument.createRange();
    return range.createContextualFragment(renderToStaticMarkup(createElement(ChatReference, this.reference)))
      .firstElementChild as HTMLElement;
  }
}

export function composerMentions(mount: ReturnType<typeof useQuoteWidgets>["mount"]) {
  function decorations(
    value: string,
    { head, empty }: SelectionRange,
    previousSkill?: SkillMention,
  ): Mentions {
    const encoded = editorMentions(value);
    const typedSkills = parsePromptMentions(maskEditorMentions(value)).filter(
      ({ kind, to }) => kind === "skill" && to < value.length,
    );
    const editingSkill =
      empty && typedSkills.some(({ from, to }) => previousSkill?.from !== from && head > from && head <= to);
    const visibleSkills = typedSkills.filter(({ from, to }) => !editingSkill || head <= from || head > to);
    const skill = visibleSkills.find(({ from }) => /^\s*$/u.test(value.slice(0, from)));
    const ranges = [...encoded, ...visibleSkills].map(({ kind, target, from, to }) =>
      Decoration.replace({
        widget:
          kind === "quote"
            ? new QuoteWidget(target, mount)
            : new MentionWidget(referenceAppearance({ kind, target })),
      }).range(from, to),
    );
    return { ranges: Decoration.set(ranges, true), skill, editingSkill };
  }

  return StateField.define<Mentions>({
    create: (state) => decorations(state.doc.toString(), state.selection.main),
    update: (current, transaction) =>
      transaction.docChanged || (current.editingSkill && transaction.selection)
        ? decorations(transaction.newDoc.toString(), transaction.newSelection.main, current.skill)
        : current,
    provide: (field) => [
      EditorView.decorations.from(field, ({ ranges }) => ranges),
      EditorView.atomicRanges.of((view) => view.state.field(field).ranges),
    ],
  });
}
