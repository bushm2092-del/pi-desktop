import {
  ApplicationError,
  jsonRpcResponseSchema,
  relayPairedHostSchema,
  relayPairingSchema,
  relaySocketUrl,
} from "@pi-desktop/protocol";
import { RpcClient, RpcRequestError } from "./rpc-client";
import { WebSocketTransport } from "./websocket-transport";

export function remoteRpcClient(relayUrl: string, serverId: string, token: string) {
  const url = relaySocketUrl(relayUrl, "client", serverId);
  return new RpcClient(new WebSocketTransport(url, token, true));
}

export async function pairRemoteHost(relayUrl: string, code: string, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const params = relayPairingSchema.safeParse({ code: code.trim() });
  if (!params.success) throw new ApplicationError("invalidPairingCode", "请输入有效的配对码。");
  const socket = new WebSocket(relaySocketUrl(relayUrl, "pair"));
  const abort = () => socket.close();
  signal?.addEventListener("abort", abort, { once: true });
  try {
    return await new Promise<ReturnType<typeof relayPairedHostSchema.parse>>((resolve, reject) => {
      const deadline = setTimeout(() => {
        reject(new ApplicationError("relayConnectionTimeout", "连接中转超时。"));
      }, 8_000);
      socket.addEventListener("open", () => {
        socket.send(
          JSON.stringify({ jsonrpc: "2.0", id: "pair", method: "relay.pair", params: params.data }),
        );
      });
      socket.addEventListener("message", ({ data }) => {
        try {
          const response = jsonRpcResponseSchema.parse(JSON.parse(data));
          if (response.id !== "pair")
            throw new ApplicationError("invalidPairingResponse", "无效的配对响应。");
          if ("error" in response) throw new RpcRequestError(response.error);
          resolve(relayPairedHostSchema.parse(response.result));
        } catch (error) {
          reject(error);
        } finally {
          clearTimeout(deadline);
        }
      });
      socket.addEventListener("error", () => {
        clearTimeout(deadline);
        reject(new ApplicationError("relayUnavailable", "无法连接 WebSocket 中转。"));
      });
      socket.addEventListener("close", () => {
        clearTimeout(deadline);
        reject(new ApplicationError("pairingClosed", "配对连接已关闭。"));
      });
    });
  } finally {
    signal?.removeEventListener("abort", abort);
    socket.close();
  }
}
