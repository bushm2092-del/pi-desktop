import { useEffect } from "react";
import { useRightPanelStore } from "../right-panel/store";
import { useThreads } from "../threads/queries";
import { useWorkspaceStore } from "../workspace/store";

export function useThreadNavigation(ready: boolean) {
  const { data, isSuccess, isFetching } = useThreads();
  useEffect(() => {
    if (ready && isSuccess && !isFetching) {
      const ids = new Set(data.map((thread) => thread.id));
      useWorkspaceStore.getState().retainThreads(ids);
      useRightPanelStore.getState().retainThreads(ids);
    }
  }, [data, isSuccess, isFetching, ready]);
}
