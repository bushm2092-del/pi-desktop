import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRpc } from "../rpc/rpc-provider";
import { errorMessage } from "@/i18n/error-message";
import { toast } from "@pi-desktop/ui/components/toast";

function matches(key: string, event: KeyboardEvent) {
  const modifiers = { ctrl: event.ctrlKey, shift: event.shiftKey, alt: event.altKey, super: event.metaKey };
  for (const [name, pressed] of Object.entries(modifiers)) {
    if (key.includes(name + "+") !== pressed) return false;
  }
  const base = key.replace(/^(?:(?:ctrl|shift|alt|super)\+)+/, "");
  const actual = event.key
    .toLowerCase()
    .replace(/^arrow/, "")
    .replace(/^ $/, "space");
  return (
    actual === base ||
    (actual === "escape" && base === "esc") ||
    (actual === "enter" && base === "return") ||
    (event.altKey && event.code.startsWith("Key") && event.code.slice(3).toLowerCase() === base)
  );
}

export function useExtensionBindings(threadId?: string) {
  const rpc = useRpc();
  const cache = useQueryClient();
  const bindings = useQuery({
    queryKey: ["extension-bindings", threadId],
    enabled: !!threadId,
    queryFn: () => rpc.request("extensions.bindings", { threadId: threadId! }),
    staleTime: 0,
  });
  useEffect(() => {
    if (!threadId) return;
    const off = rpc.on("extensions.registered", (event) => {
      if (event.threadId !== threadId) return;
      void cache.invalidateQueries({ queryKey: ["extension-bindings", threadId] });
      void cache.invalidateQueries({ queryKey: ["models", "catalog", threadId] });
      void cache.invalidateQueries({ queryKey: ["models", "thread", threadId] });
      void cache.invalidateQueries({ queryKey: ["composer-commands"] });
      void cache.invalidateQueries({ queryKey: ["extension-arguments", threadId] });
    });
    const activate=()=>void rpc.request("extensions.activate", { threadId }).catch((error) => toast.error(errorMessage(error)));
    const offPackages=rpc.on("packages.changed",activate);
    activate();
    return ()=>{off();offPackages();};
  }, [cache, rpc, threadId]);
  return {
    completions: bindings.data?.completions,
    onKeyDown(event: KeyboardEvent) {
      if (!threadId || event.isComposing || event.defaultPrevented) return false;
      const key = bindings.data?.shortcuts.find((key) => matches(key, event));
      if (!key) return false;
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat)
        void rpc.request("extensions.shortcut", { threadId, key }).catch((error) => toast.error(errorMessage(error)));
      return true;
    },
  };
}
