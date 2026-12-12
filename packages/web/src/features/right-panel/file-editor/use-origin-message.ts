import { useEffect, useState } from "react";
import { useWorkspaceStore } from "../../workspace/store";
import { useRightPanelStore } from "../store";

export function useOriginMessage(threadId?: string, messageId?: string) {
  const [returning, setReturning] = useState(false);
  const activeThread = useWorkspaceStore((state) => state.activeThreadId);

  useEffect(() => {
    if (!returning || !messageId || activeThread !== threadId) return;
    const jump = () => {
      const element = document.getElementById(messageId);
      if (!element) return;
      element.scrollIntoView({ block: "center" });
      element.focus({ preventScroll: true });
      setReturning(false);
    };
    const observer = new MutationObserver(jump);
    observer.observe(document.body, { subtree: true, childList: true });
    jump();
    const deadline = setTimeout(() => setReturning(false), 3_000);
    return () => {
      observer.disconnect();
      clearTimeout(deadline);
    };
  }, [returning, activeThread, threadId, messageId]);

  if (!threadId || !messageId) return;
  return () => {
    useWorkspaceStore.getState().openThread(threadId);
    useRightPanelStore.getState().setOpen(false);
    setReturning(true);
  };
}
