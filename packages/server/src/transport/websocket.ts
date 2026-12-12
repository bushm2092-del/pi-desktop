import { randomUUID } from "node:crypto";
import type { Server } from "node:http";
import { WebSocket, WebSocketServer } from "ws";
import { maxRpcPayloadBytes, type NotificationName, type NotificationParams } from "@pi-desktop/protocol";
import type { ConnectionState, createDispatcher } from "../rpc/dispatcher.js";

interface Peer extends ConnectionState {
  alive: boolean;
}

export function createSockets(
  http: Server,
  acceptsHost: (host: string | undefined) => boolean,
  acceptsOrigin: (origin: string | undefined) => boolean,
  receive: ReturnType<typeof createDispatcher>,
  onDisconnect: (connectionId: string) => void,
) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: maxRpcPayloadBytes });
  const peers = new Map<WebSocket, Peer>();
  const connections = new Map<ConnectionState, (frame: string) => void>();
  const pending = new Set<Promise<void>>();

  const send = (socket: WebSocket, frame: string) => {
    if (socket.readyState !== WebSocket.OPEN) return;
    if (socket.bufferedAmount > 4 * 1024 * 1024) socket.terminate();
    else
      socket.send(frame, (error) => {
        if (error) socket.terminate();
      });
  };

  function attach(peer: ConnectionState, emit: (frame: string) => void) {
    connections.set(peer, emit);
    return {
      receive(frame: string) {
        if (!connections.has(peer)) return;
        const work = receive(frame, peer, (response) => {
          if (connections.has(peer)) emit(response);
        });
        pending.add(work);
        void work.catch(console.error).finally(() => pending.delete(work));
      },
      close() {
        if (connections.delete(peer)) onDisconnect(peer.id);
      },
    };
  }

  sockets.on("connection", (socket) => {
    const peer: Peer = { id: randomUUID(), initialized: false, alive: true };
    const connection = attach(peer, (frame) => send(socket, frame));
    peers.set(socket, peer);
    const deadline = setTimeout(() => {
      if (!peer.initialized) socket.terminate();
    }, 10_000);
    socket.on("error", () => socket.terminate());
    socket.on("close", () => {
      clearTimeout(deadline);
      peers.delete(socket);
      connection.close();
    });
    socket.on("pong", () => {
      peer.alive = true;
    });
    socket.on("message", (data, binary) => {
      if (binary) {
        socket.close(1003, "Expected a JSON text frame");
        return;
      }
      connection.receive(data.toString());
    });
  });

  http.on("upgrade", (request, socket, head) => {
    if (
      request.url !== "/rpc" ||
      !acceptsHost(request.headers.host) ||
      !acceptsOrigin(request.headers.origin)
    ) {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    sockets.handleUpgrade(request, socket, head, (connection) =>
      sockets.emit("connection", connection, request),
    );
  });

  const heartbeat = setInterval(() => {
    for (const [socket, peer] of peers) {
      if (!peer.alive) socket.terminate();
      else {
        peer.alive = false;
        socket.ping();
      }
    }
  }, 25_000).unref();

  const notify = <N extends NotificationName>(method: N, params: NotificationParams<N>, accepts?: (peer: ConnectionState) => boolean) => {
    const frame = JSON.stringify({ jsonrpc: "2.0", method, params });
    for (const [peer, emit] of connections) if (peer.initialized && (!accepts || accepts(peer))) emit(frame);
  };

  /** 只推送给指定连接，用于终端输出这类属于单个连接的数据。 */
  const notifyPeer = <N extends NotificationName>(
    connectionId: string,
    method: N,
    params: NotificationParams<N>,
  ) => {
    const frame = JSON.stringify({ jsonrpc: "2.0", method, params });
    for (const [peer, emit] of connections) if (peer.initialized && peer.id === connectionId) emit(frame);
  };

  return {
    openRemotePeer: (emit: (frame: string) => void) => attach({ id: randomUUID(), initialized: true, remote: true }, emit),
    notify,
    notifyPeer,
    async close() {
      clearInterval(heartbeat);
      for (const socket of peers.keys()) socket.terminate();
      await new Promise<void>((resolve) => sockets.close(() => resolve()));
      await Promise.allSettled(pending);
    },
  };
}
