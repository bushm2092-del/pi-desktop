import { useEffect } from "react";
import { useRpc } from "../rpc/rpc-provider";

export function useActiveThreadRead(threadId: string, version: number | undefined) {
  const rpc = useRpc();

  useEffect(() => {
    if (version === undefined) return;
    let submitted = false;
    const markRead = () => {
      if (document.visibilityState !== "visible" || !document.hasFocus() || submitted) return;
      submitted = true;
      void rpc.request("threads.markRead", { scope: "thread", threadId, version }).catch(() => {
        submitted = false;
      });
    };

    window.addEventListener("focus", markRead);
    document.addEventListener("visibilitychange", markRead);
    markRead();

    return () => {
      window.removeEventListener("focus", markRead);
      document.removeEventListener("visibilitychange", markRead);
    };
  }, [rpc, threadId, version]);
}
