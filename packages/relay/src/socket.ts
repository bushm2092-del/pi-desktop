import type { IncomingMessage } from "node:http";
import { WebSocket, type RawData } from "ws";
import { relayDevicePlatformSchema, type JsonRpcId } from "@pi-desktop/protocol";

export function devicePlatform(userAgent: string | undefined) {
  return relayDevicePlatformSchema.options.find((platform) => userAgent?.includes(platform)) ?? null;
}

export function decode(data: RawData): unknown {
  try {
    return JSON.parse(data.toString());
  } catch {
    return undefined;
  }
}

export function send(socket: WebSocket, frame: string) {
  if (socket.readyState !== WebSocket.OPEN) return;
  if (socket.bufferedAmount > 4 * 1024 * 1024) {
    socket.terminate();
    return;
  }
  socket.send(frame, (error) => {
    if (error) socket.terminate();
  });
}

export function reply(socket: WebSocket, id: JsonRpcId | null, result: unknown) {
  send(socket, JSON.stringify({ jsonrpc: "2.0", id, result }));
}

export function reject(socket: WebSocket, id: JsonRpcId | null, code: number, message: string) {
  send(socket, JSON.stringify({ jsonrpc: "2.0", id, error: { code, message } }));
  socket.close(1008);
}

export function requestUrl(request: IncomingMessage) {
  return URL.parse(request.url ?? "/", "http://localhost");
}
