import { useCallback, useEffect, useRef } from "react";
import { useWorkspaceStore } from "../workspace/store";
import { useRpc } from "../rpc/rpc-provider";
import { useThreadExtension } from "./extension-host";

export function useExtensionEditor(threadId: string | undefined, text: string) {
  const state = useThreadExtension(threadId);
  const rpc = useRpc();
  const applied = useRef<string>(undefined);
  const cursor = useRef<number>(undefined);
  const last = useRef("");
  const draft = state?.draft;
  const keyboard = state?.keyboard;
  const key = useCallback(
    async (data: string) => {
      if (!threadId || !keyboard) return data;
      return (await rpc.request("extensions.key", { threadId, id: keyboard, data })).data;
    },
    [rpc, threadId, keyboard],
  );
  useEffect(() => {
    last.current = "";
    cursor.current = undefined;
    applied.current = undefined;
  }, [threadId]);
  useEffect(() => {
    if (!threadId || !state) return;
    if (draft && applied.current !== draft.id) {
      applied.current = draft.id;
      last.current = draft.text;
      cursor.current = draft.text.length;
      useWorkspaceStore.getState().setDraft(threadId, draft.text);
      void rpc
        .request("extensions.draft", { threadId, text: draft.text, cursor: draft.text.length, ack: draft.id })
        .catch(() => {});
      return;
    }

    if (last.current === text && state.editor) return;
    last.current = text;
    void rpc.request("extensions.draft", { threadId, text, cursor: cursor.current ?? text.length }).catch(() => {});
  }, [threadId, !!state, draft?.id, state?.editor?.id, text, rpc]);
  useEffect(() => {
    if (!state?.title) return;
    const previous = document.title;
    document.title = state.title;
    return () => {
      if (document.title === state.title) document.title = previous;
    };
  }, [state?.title]);
  return {
    state,
    key: keyboard ? key : undefined,
    move(position: number) {
      cursor.current = position;
      if (!state || !threadId || state.editor || last.current !== text) return;
      void rpc.request("extensions.draft", { threadId, text, cursor: position }).catch(() => {});
    },
  };
}
