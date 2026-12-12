import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { WebSocket, WebSocketServer, type RawData } from "ws";
import {
  BusinessErrorCode,
  JsonRpcErrorCode,
  jsonRpcRequestSchema,
  maxRelayPayloadBytes,
  maxRpcPayloadBytes,
  methods,
  relayDeviceRevokedCloseCode,
  relayIssuePairing,
  relayListDevices,
  relayNotice,
  relayNoticeSchema,
  relayPairingSchema,
  relayRegistrationSchema,
  relayRevokeDevice,
  relayServerIdSchema,
  relayTokenSchema,
  type JsonRpcId,
} from "@pi-desktop/protocol";
import { RelayRegistry } from "./registry.js";
import { decode, devicePlatform, reject, reply, requestUrl, send } from "./socket.js";

interface RelayOptions {
  host?: string;
  port: number;
  databasePath: string;
}

interface Channel {
  client: WebSocket;
  agent: WebSocket;
  deviceId: string;
  initializeId: JsonRpcId | null;
  ready: boolean;
  markReady: () => void;
}

export async function startRelay(options: RelayOptions) {
  const registry = new RelayRegistry(options.databasePath);
  const agents = new Map<string, WebSocket>();
  const channels = new Map<string, Channel>();
  const alive = new WeakSet<WebSocket>();
  const http = createServer((request, response) => {
    if (request.method === "GET" && request.url === "/healthz") {
      response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" }).end("ok");
    } else {
      response.writeHead(404).end();
    }
  });
  const sockets = new WebSocketServer({ noServer: true, maxPayload: maxRelayPayloadBytes });

  function notify(
    socket: WebSocket,
    method: "relay.open" | "relay.close" | "relay.frame",
    params: { channelId: string; frame: string } | { channelId: string },
  ) {
    send(socket, JSON.stringify(relayNotice(method, params)));
  }

  function closeAgent(socket: WebSocket) {
    for (const [channelId, channel] of channels) {
      if (channel.agent !== socket) continue;
      channels.delete(channelId);
      channel.client.close(1012, "远程主机已断开");
    }
  }

  function acceptAgent(socket: WebSocket, ready: () => void) {
    let serverId: string | undefined;
    socket.on("close", () => {
      if (serverId && agents.get(serverId) === socket) agents.delete(serverId);
      closeAgent(socket);
    });
    return (data: RawData) => {
      const message = decode(data);
      if (!serverId) {
        const request = jsonRpcRequestSchema.safeParse(message);
        const params =
          request.success && request.data.method === "relay.register"
            ? relayRegistrationSchema.safeParse(request.data.params)
            : undefined;
        if (!request.success || !params?.success) {
          reject(socket, request.data?.id ?? null, JsonRpcErrorCode.InvalidRequest, "请先注册远程主机");
          return;
        }
        const { name, agentToken } = params.data;
        serverId = registry.registerAgent(name, agentToken);
        const previous = agents.get(serverId);
        agents.set(serverId, socket);
        if (previous) {
          closeAgent(previous);
          previous.terminate();
        }
        ready();
        reply(socket, request.data.id, { serverId, issuePairing: true, manageDevices: true });
        return;
      }
      if (agents.get(serverId) !== socket) return;
      const request = jsonRpcRequestSchema.safeParse(message);
      if (request.success && request.data.method === relayIssuePairing.method) {
        const { id, params } = request.data;
        if (!relayIssuePairing.params.safeParse(params === undefined ? {} : params).success) {
          reject(socket, id, JsonRpcErrorCode.InvalidParams, "无效的邀请请求");
          return;
        }
        const invitation = registry.issuePairing(serverId);
        if (invitation) reply(socket, id, invitation);
        else reject(socket, id, BusinessErrorCode.NotFound, "远程主机未登记");
        return;
      }
      if (request.success && request.data.method === relayListDevices.method) {
        const { id, params } = request.data;
        if (!relayListDevices.params.safeParse(params === undefined ? {} : params).success) {
          reject(socket, id, JsonRpcErrorCode.InvalidParams, "无效的设备列表请求");
          return;
        }
        const connected = new Set<string>();
        for (const channel of channels.values()) {
          if (channel.agent === socket && channel.ready) connected.add(channel.deviceId);
        }
        reply(socket, id, registry.listDevices(serverId).map((device) => ({
          ...device,
          connected: connected.has(device.id),
        })));
        return;
      }
      if (request.success && request.data.method === relayRevokeDevice.method) {
        const { id, params } = request.data;
        const input = relayRevokeDevice.params.safeParse(params);
        if (!input.success) {
          reject(socket, id, JsonRpcErrorCode.InvalidParams, "无效的设备撤销请求");
          return;
        }
        const { deviceId } = input.data;
        registry.revokeDevice(serverId, deviceId);
        for (const [channelId, channel] of channels) {
          if (channel.agent !== socket || channel.deviceId !== deviceId) continue;
          channels.delete(channelId);
          notify(socket, "relay.close", { channelId });
          channel.client.close(relayDeviceRevokedCloseCode);
        }
        reply(socket, id, {});
        return;
      }
      const notice = relayNoticeSchema.safeParse(message);
      if (!notice.success) {
        socket.close(1008);
        return;
      }
      const { method, params } = notice.data;
      const channel = channels.get(params.channelId);
      if (channel?.agent !== socket) return;
      if (method === "relay.ready" && !channel.ready) {
        channel.ready = true;
        channel.markReady();
        reply(channel.client, channel.initializeId, { nativeFolders: false });
      } else if (
        method === "relay.frame" &&
        channel.ready &&
        Buffer.byteLength(notice.data.params.frame) <= maxRpcPayloadBytes
      ) {
        send(channel.client, notice.data.params.frame);
      } else if (method === "relay.close") {
        channels.delete(params.channelId);
        channel.client.close(1012, "远程通道已关闭");
      }
    };
  }

  function acceptClient(socket: WebSocket, serverId: string, ready: () => void) {
    let channelId: string | undefined;
    socket.on("close", () => {
      if (!channelId) return;
      const channel = channels.get(channelId);
      if (channel?.client !== socket) return;
      channels.delete(channelId);
      notify(channel.agent, "relay.close", { channelId });
    });
    return (data: RawData) => {
      const frame = data.toString();
      if (Buffer.byteLength(frame) > maxRpcPayloadBytes) {
        socket.close(1009);
        return;
      }
      if (channelId) {
        const channel = channels.get(channelId);
        if (!channel?.ready) {
          socket.close(1008);
          return;
        }
        notify(channel.agent, "relay.frame", { channelId, frame });
        return;
      }
      const request = jsonRpcRequestSchema.safeParse(decode(data));
      const params =
        request.success && request.data.method === "system.initialize"
          ? methods["system.initialize"].params.safeParse(request.data.params)
          : undefined;
      if (!request.success || !params?.success) {
        reject(socket, request.data?.id ?? null, JsonRpcErrorCode.InvalidRequest, "请先初始化连接");
        return;
      }
      const token = relayTokenSchema.safeParse(params.data.token);
      const deviceId = token.success ? registry.authenticateDevice(serverId, token.data) : undefined;
      if (!deviceId) {
        reject(socket, request.data.id, BusinessErrorCode.Unauthorized, "设备配对凭据无效");
        return;
      }
      const agent = agents.get(serverId);
      if (agent?.readyState !== WebSocket.OPEN) {
        reject(socket, request.data.id, BusinessErrorCode.Unavailable, "远程主机离线");
        return;
      }
      channelId = randomUUID();
      channels.set(channelId, {
        client: socket,
        agent,
        deviceId,
        initializeId: request.data.id,
        ready: false,
        markReady: ready,
      });
      notify(agent, "relay.open", { channelId });
    };
  }

  function acceptPairing(socket: WebSocket, ready: () => void, userAgent: string | undefined) {
    return (data: RawData) => {
      const request = jsonRpcRequestSchema.safeParse(decode(data));
      const params =
        request.success && request.data.method === "relay.pair"
          ? relayPairingSchema.safeParse(request.data.params)
          : undefined;
      if (!request.success || !params?.success) {
        reject(socket, request.data?.id ?? null, JsonRpcErrorCode.InvalidRequest, "无效的配对请求");
        return;
      }
      const paired = registry.redeemPairing(params.data.code, devicePlatform(userAgent));
      if (!paired) {
        reject(socket, request.data.id, BusinessErrorCode.Unauthorized, "配对码无效、过期或已使用");
        return;
      }
      ready();
      reply(socket, request.data.id, paired);
      socket.close();
    };
  }

  http.on("upgrade", (request, socket, head) => {
    const url = requestUrl(request);
    const clientId = url?.pathname === "/client" && url.searchParams.size === 1
      ? relayServerIdSchema.safeParse(url.searchParams.get("serverId")).data
      : undefined;
    if (!url || (url.pathname !== "/agent" && url.pathname !== "/pair" && !clientId)) {
      socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
      return;
    }
    sockets.handleUpgrade(request, socket, head, (ws) => {
      alive.add(ws);
      ws.on("pong", () => alive.add(ws));
      ws.on("error", () => ws.terminate());
      const deadline = setTimeout(() => ws.terminate(), 8_000);
      const ready = () => clearTimeout(deadline);
      ws.on("close", ready);
      const receive = clientId
        ? acceptClient(ws, clientId, ready)
        : url.pathname === "/agent"
          ? acceptAgent(ws, ready)
          : acceptPairing(ws, ready, request.headers["user-agent"]);
      ws.on("message", (data, binary) => {
        if (ws.readyState !== WebSocket.OPEN) return;
        if (binary) {
          ws.close(1003);
          return;
        }
        try {
          receive(data);
        } catch {
          console.error("Relay frame processing failed");
          ws.close(1011);
        }
      });
    });
  });

  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      if (!alive.delete(socket)) socket.terminate();
      else if (socket.readyState === WebSocket.OPEN) socket.ping();
    }
  }, 25_000).unref();

  let closing: Promise<void> | undefined;
  function close() {
    return (closing ??= (async () => {
      clearInterval(heartbeat);
      for (const socket of sockets.clients) socket.terminate();
      await Promise.all([
        new Promise<void>((resolve) => sockets.close(() => resolve())),
        new Promise<void>((resolve) => http.close(() => resolve())),
      ]);
      registry.close();
    })());
  }

  try {
    await new Promise<void>((resolve, reject) => {
      http.once("error", reject);
      http.listen(options.port, options.host ?? "127.0.0.1", () => {
        http.off("error", reject);
        resolve();
      });
    });
    const address = http.address();
    if (!address || typeof address === "string") throw new Error("找不到中转监听端口");
    return { port: address.port, close };
  } catch (error) {
    await close();
    throw error;
  }
}
