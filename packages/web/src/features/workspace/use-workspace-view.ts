import { useEffect, useState } from "react";
import type { WorkspaceView } from "@pi-desktop/protocol";
import { useRemoteHosts } from "../remote/remote-hosts";
import { useRpc } from "../rpc/rpc-provider";
import { useWorkspaceStore } from "./store";

function changedEntries<Value>(before: Record<string, Value>, after: Record<string, Value>) {
  return Object.fromEntries(Object.entries(after).filter(([id, value]) => before[id] !== value));
}

export function useWorkspaceView() {
  const rpc = useRpc();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let disposed = false;
    let restored = false;
    let restoring = false;
    let applying = false;
    let pending: Partial<WorkspaceView> = {};
    let saving = false;
    const revision = useRemoteHosts.getState().revision;
    const currentWorkspace = () => useRemoteHosts.getState().revision === revision;

    async function flush() {
      if (disposed || !currentWorkspace() || !restored || saving || !Object.keys(pending).length) return;
      saving = true;
      const patch = pending;
      pending = {};
      try {
        await rpc.request("workspace.update", patch);
      } catch {
        pending = {
          ...patch,
          ...pending,
          modelChoices: { ...patch.modelChoices, ...pending.modelChoices },
          readingPositions: { ...patch.readingPositions, ...pending.readingPositions },
        };
        return;
      } finally {
        saving = false;
      }
      void flush();
    }

    const initial = useWorkspaceStore.getState();
    async function restore() {
      if (restoring) return;
      restoring = true;
      try {
        const view = await rpc.request("workspace.get", {});
        if (disposed || !currentWorkspace()) return;
        applying = true;
        useWorkspaceStore.setState((current) => ({
          activeThreadId:
            revision === 0 && current.backHistory === initial.backHistory && current.forwardHistory === initial.forwardHistory
              ? view.activeThreadId
              : current.activeThreadId,
          modelChoices: { ...view.modelChoices, ...current.modelChoices },
          readingPositions: { ...view.readingPositions, ...current.readingPositions },
        }));
        restored = true;
        void flush();
      } catch {
        return;
      } finally {
        applying = false;
        restoring = false;
        if (!disposed) setReady(true);
      }
    }

    const unsubscribe = useWorkspaceStore.subscribe((current, before) => {
      if (applying || !currentWorkspace()) return;
      if (current.activeThreadId !== before.activeThreadId) pending.activeThreadId = current.activeThreadId;
      if (current.modelChoices !== before.modelChoices) {
        pending.modelChoices = {
          ...pending.modelChoices,
          ...changedEntries(before.modelChoices, current.modelChoices),
        };
      }
      if (current.readingPositions !== before.readingPositions) {
        pending.readingPositions = {
          ...pending.readingPositions,
          ...changedEntries(before.readingPositions, current.readingPositions),
        };
      }
      void flush();
    });
    const offReconnect = rpc.onReconnect(() => void (restored ? flush() : restore()));
    void restore();

    return () => {
      disposed = true;
      unsubscribe();
      offReconnect();
    };
  }, [rpc]);

  return ready;
}
