import { randomUUID } from "node:crypto";
import {
  ApplicationError,
  jsonRpcResponseSchema,
  maxRelayPayloadBytes,
  maxRpcPayloadBytes,
  relayIssuePairing,
  relayListDevices,
  relayNotice,
  relayNoticeSchema,
  relayRegisteredSchema,
  relayRevokeDevice,
  relaySocketUrl,
} from "@pi-desktop/protocol";
import { WebSocket } from "ws";

export interface RelayConnectorOptions {
  url: string;
  name: string;
  onRegistered?: (serverId: string) => void;
  onRejected?: () => void;
}

interface RemotePeer {
  receive(frame: string): void;
  close(): void;
}

interface PendingRequest {
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
  deadline: ReturnType<typeof setTimeout>;
}

function relayUnavailable() {
  return new ApplicationError("relayUnavailable", "无法连接 WebSocket 中转。");
}

export function startRelayConnector(
  options: RelayConnectorOptions,
  agentToken: string,
  openPeer: (send: (frame: string) => void) => RemotePeer,
) {
  const url = relaySocketUrl(options.url, "agent");
  const { name, onRegistered, onRejected } = options;
  let disposed = false;
  let socket: WebSocket | undefined;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let registeredId: string | undefined;
  const peers = new Map<string, RemotePeer>();
  const requests = new Map<string, PendingRequest>();
  let pairingSupport: boolean | undefined;
  let deviceManagement = false;

  function takeRequest(id: string) {
    const pending = requests.get(id);
    if (pending) {
      requests.delete(id);
      clearTimeout(pending.deadline);
    }
    return pending;
  }

  function disconnectRequests() {
    pairingSupport = undefined;
    deviceManagement = false;
    for (const id of requests.keys()) takeRequest(id)?.reject(relayUnavailable());
  }

  function request(method: string, params: object) {
    const connection = socket;
    if (connection?.readyState !== WebSocket.OPEN || pairingSupport === undefined) throw relayUnavailable();
    if (connection.bufferedAmount > 4 * 1024 * 1024) {
      connection.terminate();
      throw relayUnavailable();
    }
    const id = randomUUID();
    return new Promise<unknown>((resolve, reject) => {
      const deadline = setTimeout(() => takeRequest(id)?.reject(relayUnavailable()), 8_000).unref();
      requests.set(id, { resolve, reject, deadline });
      connection.send(JSON.stringify({ jsonrpc: "2.0", id, method, params }), (error) => {
        if (error) connection.terminate();
      });
    });
  }

  function connect() {
    const connection = new WebSocket(url, { maxPayload: maxRelayPayloadBytes, handshakeTimeout: 8_000 });
    socket = connection;
    let registered = false;
    let rejected = false;
    let alive = true;
    const deadline = setTimeout(() => connection.terminate(), 8_000).unref();
    const heartbeat = setInterval(() => {
      if (connection.readyState !== WebSocket.OPEN) return;
      if (!alive) {
        connection.terminate();
        return;
      }
      alive = false;
      connection.ping();
    }, 25_000).unref();
    const send = (message: unknown) => {
      if (connection.readyState !== WebSocket.OPEN) return;
      if (connection.bufferedAmount > 4 * 1024 * 1024) {
        connection.terminate();
        return;
      }
      connection.send(JSON.stringify(message), (error) => {
        if (error) connection.terminate();
      });
    };

    connection.on("error", () => connection.terminate());
    connection.on("pong", () => {
      alive = true;
    });
    connection.on("open", () => {
      send({
        jsonrpc: "2.0",
        id: "relay-register",
        method: "relay.register",
        params: { name, agentToken },
      });
    });
    connection.on("message", (data, binary) => {
      try {
        if (binary || disposed) return;
        const value: unknown = JSON.parse(data.toString());
        if (!registered) {
          const response = jsonRpcResponseSchema.parse(value);
          if (response.id !== "relay-register") throw new Error("意外的主机注册响应");
          if ("error" in response) {
            rejected = true;
            if (onRejected) onRejected();
            else console.error(`远程主机注册失败：${response.error.message}`);
            connection.close();
            return;
          }
          const { serverId, issuePairing, manageDevices } = relayRegisteredSchema.parse(response.result);
          pairingSupport = issuePairing === true;
          deviceManagement = manageDevices === true;
          registered = true;
          failures = 0;
          clearTimeout(deadline);
          if (registeredId !== serverId) {
            registeredId = serverId;
            onRegistered?.(serverId);
          }
          return;
        }

        const response = jsonRpcResponseSchema.safeParse(value);
        if (response.success) {
          const { id } = response.data;
          if (typeof id !== "string") return;
          const pending = takeRequest(id);
          if (!pending) return;
          if ("result" in response.data) pending.resolve(response.data.result);
          else pending.reject(new ApplicationError("invalidPairingResponse", "无效的配对响应。"));
          return;
        }

        const notice = relayNoticeSchema.parse(value);
        const { channelId } = notice.params;
        if (notice.method === "relay.open") {
          if (peers.has(channelId)) return;
          const peer = openPeer((frame) => {
            if (Buffer.byteLength(frame) > maxRpcPayloadBytes) {
              peers.get(channelId)?.close();
              peers.delete(channelId);
              send(relayNotice("relay.close", { channelId }));
              return;
            }
            send(relayNotice("relay.frame", { channelId, frame }));
          });
          peers.set(channelId, peer);
          send(relayNotice("relay.ready", { channelId }));
        } else if (notice.method === "relay.frame") {
          if (Buffer.byteLength(notice.params.frame) > maxRpcPayloadBytes) return;
          peers.get(channelId)?.receive(notice.params.frame);
        } else if (notice.method === "relay.close") {
          peers.get(channelId)?.close();
          peers.delete(channelId);
        }
      } catch {
        connection.close(1008);
      }
    });
    connection.on("close", () => {
      disconnectRequests();
      clearTimeout(deadline);
      clearInterval(heartbeat);
      for (const peer of peers.values()) peer.close();
      peers.clear();
      if (!disposed && !rejected) {
        const delay = Math.min(500 * 2 ** failures++, 10_000);
        retry = setTimeout(connect, delay).unref();
      }
    });
  }

  connect();
  return {
    pairingStatus() {
      if (socket?.readyState !== WebSocket.OPEN || pairingSupport === undefined) return "offline";
      return pairingSupport ? "ready" : "unsupported";
    },
    async issuePairing() {
      if (!pairingSupport) throw relayUnavailable();
      const result = relayIssuePairing.result.safeParse(await request(relayIssuePairing.method, {}));
      if (!result.success) throw new ApplicationError("invalidPairingResponse", "无效的配对响应。");
      return result.data;
    },
    async listDevices() {
      if (socket?.readyState !== WebSocket.OPEN || pairingSupport === undefined) throw relayUnavailable();
      if (!deviceManagement) return null;
      const result = relayListDevices.result.safeParse(await request(relayListDevices.method, {}));
      if (!result.success) throw new ApplicationError("invalidPairingResponse", "无效的配对响应。");
      return result.data;
    },
    async revokeDevice(deviceId: string) {
      if (!deviceManagement) throw relayUnavailable();
      const result = relayRevokeDevice.result.safeParse(await request(relayRevokeDevice.method, { deviceId }));
      if (!result.success) throw new ApplicationError("invalidPairingResponse", "无效的配对响应。");
      return result.data;
    },
    close() {
      disposed = true;
      disconnectRequests();
      clearTimeout(retry);
      for (const peer of peers.values()) peer.close();
      peers.clear();
      socket?.terminate();
    },
  };
}
