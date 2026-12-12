import { isolateHistory } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";

export function replaceInput(
  view: EditorView | null,
  from: number,
  to: number,
  insert: string,
  caret = insert.length,
) {
  view?.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + caret },
    scrollIntoView: true,
    annotations: isolateHistory.of("full"),
    userEvent: "input.complete",
  });
}
