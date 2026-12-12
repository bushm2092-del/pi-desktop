import { QueryClient } from "@tanstack/react-query";
import { remoteRpcClient, RpcClient, WebSocketTransport } from "@pi-desktop/client";
import { remoteHostKey, type RemoteHost } from "../remote/remote-hosts";
import { rendererPlatform } from "@pi-desktop/platform/renderer";

interface WorkspaceConnection {
  id: number;
  key: string | null;
  client: RpcClient;
  configured: boolean;
  cache: QueryClient;
}

const connections = new Map<string | null, WorkspaceConnection>();
let nextConnectionId = 1;

function localConnection() {
  const url =
    document.querySelector<HTMLMetaElement>('meta[name="pi-rpc-url"]')?.content ??
    new URL("/rpc", location.href.replace(/^http/, "ws")).href;
  const token = document.querySelector<HTMLMetaElement>('meta[name="pi-rpc-token"]')?.content ?? "";
  const sameOrigin = URL.parse(url.replace(/^ws/, "http"))?.origin === location.origin;
  const nativeFolderToken =
    sameOrigin || url === rendererPlatform.devRpcUrl ? rendererPlatform.nativeFolderToken : undefined;
  return { client: new RpcClient(new WebSocketTransport(url, token, false, nativeFolderToken)), configured: !!token };
}

export function workspaceConnection(host: RemoteHost | null): WorkspaceConnection {
  const key = host ? remoteHostKey(host) : null;
  const existing = connections.get(key);
  if (existing) return existing;
  const settings = { queries: { staleTime: Infinity, retry: false } };
  const connection = {
    id: nextConnectionId++,
    key,
    cache: new QueryClient({ defaultOptions: settings }),
    ...(host
      ? { client: remoteRpcClient(host.relayUrl, host.serverId, host.token), configured: true }
      : localConnection()),
  };
  connections.set(key, connection);
  return connection;
}

export function forgetWorkspaceConnection(key: string) {
  connections.get(key)?.client.dispose();
  connections.delete(key);
}
