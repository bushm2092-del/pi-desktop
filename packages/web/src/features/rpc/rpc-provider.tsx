import { createContext, Fragment, use, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { QueryClientProvider, useQuery } from "@tanstack/react-query";
import type { RpcClient } from "@pi-desktop/client";
import { activeHost, useRemoteHosts } from "../remote/remote-hosts";
import { workspaceConnection } from "./workspaces";

const RpcContext = createContext<RpcClient | null>(null);
const ConnectionConfiguredContext = createContext(false);

export function RpcProvider({ children }: { children: ReactNode }) {
  const host = useRemoteHosts(activeHost);
  const { key, client, configured, cache } = workspaceConnection(host);
  useEffect(() => {
    const offReconnect = client.onReconnect(() => {
      void cache.invalidateQueries();
    });
    const offModelsChanged = client.on("models.changed", () => {
      void cache.invalidateQueries({ queryKey: ["models"] });
      void cache.invalidateQueries({ queryKey: ["model-providers"] });
    });
    void cache.invalidateQueries();
    return () => {
      offModelsChanged();
      offReconnect();
    };
  }, [client, cache]);

  return (
    <RpcContext value={client}>
      <ConnectionConfiguredContext value={configured}>
        <QueryClientProvider client={cache}>
          <Fragment key={key ?? "local"}>{children}</Fragment>
        </QueryClientProvider>
      </ConnectionConfiguredContext>
    </RpcContext>
  );
}

export function useRpc() {
  const client = use(RpcContext);
  if (!client) throw new Error("useRpc must be used within RpcProvider");
  return client;
}

export function useConnectionCapabilities() {
  const client = useRpc();
  return useQuery({
    queryKey: ["backend", "capabilities"],
    queryFn: () => client.ready(),
    networkMode: "always",
  });
}

export function useConnectionStatus() {
  const configured = use(ConnectionConfiguredContext);
  const client = useRpc();
  const status = useSyncExternalStore(client.subscribeConnectionStatus, client.getConnectionStatus);
  const capabilities = useConnectionCapabilities();
  return {
    configured,
    reconnectAttempt: status.phase === "reconnecting" ? Math.max(1, status.attempt) : null,
    error: status.phase === "error" ? status.error : status.phase === "initial" ? capabilities.error : null,
  };
}
