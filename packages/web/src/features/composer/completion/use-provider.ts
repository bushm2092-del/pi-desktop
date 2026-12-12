import { useEffect, useRef, useState, type RefObject } from "react";
import type { EditorView } from "@codemirror/view";
import { isolateHistory } from "@codemirror/commands";
import type { MethodResult } from "@pi-desktop/protocol";
import { toast } from "@pi-desktop/ui/components/toast";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import type { ComposerCursor } from "../input/composer-input";

type Batch = NonNullable<MethodResult<"extensions.suggest">>;
export function useProvider(threadId: string | undefined, id: string | undefined, view: RefObject<EditorView | null>) {
  const rpc = useRpc();
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [batch, setBatch] = useState<Batch>();
  function reset() {
    clearTimeout(timer.current);
    seq.current++;
    setBatch(undefined);
  }
  useEffect(() => {
    reset();
    return () => {
      seq.current++;
      clearTimeout(timer.current);
    };
  }, [id, threadId, rpc]);
  function request(cursor?: ComposerCursor, force = false) {
    reset();
    if (!threadId || !id || !cursor || cursor.start !== cursor.end || view.current?.composing) return;
    const ticket = seq.current;
    timer.current = setTimeout(
      () => {
        if (!view.current?.hasFocus || view.current.composing) return;
        void rpc
          .request("extensions.suggest", { threadId, id, text: cursor.value, cursor: cursor.start, force })
          .then((result) => {
            if (seq.current === ticket && result?.items.length) setBatch(result);
          })
          .catch((e) => {
            if (force && seq.current === ticket) toast.error(errorMessage(e));
          });
      },
      force ? 0 : 110,
    );
  }
  function force() {
    const editor = view.current;
    if (!id || !editor || !editor.state.selection.main.empty) return false;
    const start = editor.state.selection.main.head;
    request({ value: editor.state.doc.toString(), start, end: start }, true);
    return true;
  }
  async function pick(index: number) {
    const editor = view.current;
    if (!editor || !threadId || !batch) return;
    reset();
    const ticket = seq.current;
    const doc = editor.state.doc;
    try {
      const result = await rpc.request("extensions.applySuggestion", { threadId, id: batch.id, index });
      if (!result || seq.current !== ticket || editor !== view.current || doc !== editor.state.doc) return;
      editor.dispatch({
        changes: { from: 0, to: doc.length, insert: result.text },
        selection: { anchor: result.cursor },
        scrollIntoView: true,
        annotations: isolateHistory.of("full"),
        userEvent: "input.complete",
      });
      editor.focus();
    } catch (e) {
      toast.error(errorMessage(e instanceof Error ? e : new Error(String(e))));
    }
  }
  return { batch, request, pick, force, reset };
}
