import { once } from "node:events";
import WebSocket from "ws";

export async function connect(base, options, path = "/rpc") {
  const url = new URL(path, base.replace(/^http/, "ws"));
  const socket = new WebSocket(url, options);
  const frames = [];
  const listeners = new Set();
  let nextId = 1;
  socket.on("message", (data) => {
    const frame = JSON.parse(data.toString());
    frames.push(frame);
    listeners.forEach((listener) => listener(frame));
  });
  await once(socket, "open");

  function waitFrame(predicate, after = 0, timeout = 8_000) {
    const existing = frames.slice(after).find(predicate);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const deadline = setTimeout(() => {
        listeners.delete(listener);
        reject(new Error(`Missing RPC frame after frame ${after}: ${JSON.stringify(frames.slice(after))}`));
      }, timeout);
      const listener = (frame) => {
        if (!predicate(frame)) return;
        clearTimeout(deadline);
        listeners.delete(listener);
        resolve(frame);
      };
      listeners.add(listener);
    });
  }

  return {
    frames,
    socket,
    waitFrame,
    async request(method, params = {}) {
      const id = nextId++;
      const after = frames.length;
      socket.send(JSON.stringify({ jsonrpc: "2.0", id, method, params }));
      return waitFrame((frame) => frame.id === id, after);
    },
    async close() {
      if (socket.readyState === WebSocket.CLOSED) return;
      const closed = once(socket, "close");
      socket.close();
      await closed;
    },
  };
}
