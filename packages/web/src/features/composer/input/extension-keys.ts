import { EditorView, runScopeHandlers } from "@codemirror/view";

const keys: Record<string, string> = {
  ArrowDown: "\x1b[B",
  ArrowUp: "\x1b[A",
  ArrowLeft: "\x1b[D",
  ArrowRight: "\x1b[C",
  Escape: "\x1b",
  Enter: "\r",
};
type Pending = { from: number; to: number; original: string; typed: string };
type Listener = (data: string) => Promise<string | null>;

// A slow or disconnected extension host must not block local navigation and submission.
async function forward(send: Listener, data: string) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      send(data),
      new Promise<string>((resolve) => {
        timer = setTimeout(() => resolve(data), 350);
      }),
    ]);
  } catch {
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// Native typing stays synchronous. Map later plugin edits through intervening CodeMirror transactions.
export function extensionKeys(listener: () => Listener | undefined, handle: (event: KeyboardEvent) => boolean) {
  const pending = new Set<Pending>();
  let queue = Promise.resolve();
  const track = EditorView.updateListener.of((update) => {
    if (!update.docChanged) return;
    for (const change of pending) {
      if (update.changes.touchesRange(change.from, change.to) === "cover") {
        pending.delete(change);
        continue;
      }
      change.from = update.changes.mapPos(change.from, 1);
      change.to = update.changes.mapPos(change.to, -1);
    }
    const send = listener();
    if (
      !send ||
      update.view.composing ||
      !update.transactions.some((t) => t.isUserEvent("input.type") && !t.isUserEvent("input.type.compose"))
    )
      return;
    update.changes.iterChanges((from, to, start, end, insert) => {
      const typed = insert.toString();
      if (!typed || typed.length > 128 || /[\r\n\uFFFC]/.test(typed)) return;
      const change = { from: start, to: end, original: update.startState.doc.sliceString(from, to), typed };
      pending.add(change);
      const answer = forward(send, typed);
      queue = queue
        .catch(() => {})
        .then(async () => {
          const result = await answer;
          const view = update.view;
          if (
            !pending.delete(change) ||
            listener() !== send ||
            result === typed ||
            !view.dom.isConnected ||
            view.composing ||
            change.from >= change.to
          )
            return;
          if (view.state.doc.sliceString(change.from, change.to) !== typed) return;
          view.dispatch({
            changes: { from: change.from, to: change.to, insert: result ?? change.original },
            userEvent: "input.extension",
          });
        });
    });
  });
  function intercept(event: KeyboardEvent, view: EditorView) {
    const send = listener();
    const data = keys[event.key];
    if (!send || !data || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return false;
    event.preventDefault();
    event.stopPropagation();
    const answer = forward(send, data);
    const doc = view.state.doc;
    queue = queue
      .catch(() => {})
      .then(async () => {
        const result = await answer;
        if (listener() !== send || !result || !view.dom.isConnected || !view.hasFocus || view.composing) return;
        const key = Object.keys(keys).find((k) => keys[k] === result);
        if (!key) {
          if (!result.includes("\x1b")) view.dispatch(view.state.replaceSelection(result));
          return;
        }
        if (doc !== view.state.doc && view.state.doc.length > doc.length) return;
        const replay = new KeyboardEvent("keydown", { key, code: key, cancelable: true });
        if (!handle(replay)) runScopeHandlers(view, replay, "editor");
      });
    return true;
  }
  return { track, intercept };
}
