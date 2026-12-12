import {
  ApplicationError,
  BusinessErrorCode,
  jsonRpcResponseSchema,
  maxRpcPayloadBytes,
  methods,
  relayDeviceRevokedCloseCode,
} from "@pi-desktop/protocol";
import { RpcRequestError } from "./rpc-client";
import type { ConnectionCapabilities, ConnectionStatus, Transport } from "./transport";

interface Connection {
  socket: WebSocket;
  ready: Promise<ConnectionCapabilities>;
}

const initializeId = "pi.initialize";
const stableConnectionMs = 800;

export class WebSocketTransport implements Transport {
  private connection?: Connection;
  private onFrame: (frame: string) => void = () => {};
  private onLost: (error: Error) => void = () => {};
  private readonly reconnectListeners = new Set<() => void>();
  private readonly statusListeners = new Set<() => void>();
  private status: ConnectionStatus = { phase: "initial" };
  private retry?: ReturnType<typeof setTimeout>;
  private stabilityCheck?: ReturnType<typeof setTimeout>;
  private failures = 0;
  private interrupted = false;
  private closed = false;
  private pairingError?: ApplicationError;

  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly remote = false,
    private readonly nativeFolderToken?: string,
  ) {}

  private get label() {
    return this.remote ? "远程主机" : "本地后端";
  }

  private disconnected() {
    return new ApplicationError(this.remote ? "remoteDisconnected" : "localDisconnected", `${this.label}连接已断开`);
  }

  async send(frame: string) {
    if (new TextEncoder().encode(frame).length > maxRpcPayloadBytes) {
      throw new ApplicationError("requestTooLarge", "请求内容过大，请缩短文本或减少图片");
    }
    const connection = this.connect();
    await connection.ready;
    if (connection.socket.readyState !== WebSocket.OPEN) throw this.disconnected();
    connection.socket.send(frame);
  }

  async ready() {
    return this.connect().ready;
  }

  getConnectionStatus() {
    return this.status;
  }

  subscribeConnectionStatus(handler: () => void) {
    this.statusListeners.add(handler);
    return () => {
      this.statusListeners.delete(handler);
    };
  }

  private setStatus(status: ConnectionStatus) {
    this.status = status;
    this.statusListeners.forEach((handler) => handler());
  }

  onMessage(handler: (frame: string) => void) {
    this.onFrame = handler;
  }

  onDisconnect(handler: (error: Error) => void) {
    this.onLost = handler;
  }

  onReconnect(handler: () => void) {
    this.reconnectListeners.add(handler);
    return () => {
      this.reconnectListeners.delete(handler);
    };
  }

  close() {
    this.closed = true;
    clearTimeout(this.retry);
    clearTimeout(this.stabilityCheck);
    this.connection?.socket.close();
    this.reconnectListeners.clear();
    this.statusListeners.clear();
  }

  private connect(): Connection {
    if (this.closed) throw new ApplicationError("connectionClosed", "连接已关闭");
    if (this.pairingError) throw this.pairingError;
    if (!this.token) throw new ApplicationError("localConnectionUnconfigured", "页面未配置本地后端连接");
    if (this.connection) return this.connection;
    clearTimeout(this.retry);
    const socket = new WebSocket(this.url);
    const ready = this.authenticate(socket);
    const connection = { socket, ready };
    this.connection = connection;
    void ready.catch(() => {});
    if (this.status.phase === "reconnecting") {
      this.setStatus({ phase: "reconnecting", attempt: this.status.attempt + 1 });
    }
    return connection;
  }

  private authenticate(socket: WebSocket) {
    return new Promise<ConnectionCapabilities>((resolve, reject) => {
      let authenticated = false;
      let rejection: Error | undefined;
      const deadline = setTimeout(() => {
        rejection = new ApplicationError(this.remote ? "remoteConnectionTimeout" : "localConnectionTimeout", `连接${this.label}超时`);
        socket.close();
      }, 8_000);

      socket.addEventListener("open", () => {
        socket.send(
          JSON.stringify({
            jsonrpc: "2.0",
            id: initializeId,
            method: "system.initialize",
            params: { token: this.token, nativeFolderToken: this.nativeFolderToken },
          }),
        );
      });
      socket.addEventListener("message", ({ data }) => {
        if (typeof data !== "string") return;
        if (authenticated) {
          this.onFrame(data);
          return;
        }
        try {
          const response = jsonRpcResponseSchema.parse(JSON.parse(data));
          if (response.id !== initializeId) return;
          if ("error" in response) throw new RpcRequestError(response.error);
          const capabilities = methods["system.initialize"].result.parse(response.result);
          clearTimeout(deadline);
          authenticated = true;
          this.failures = 0;
          if (this.status.phase === "reconnecting") {
            // Keep the same reconnect episode through brief connections that drop right after authentication.
            this.stabilityCheck = setTimeout(() => {
              if (socket.readyState === WebSocket.OPEN) this.setStatus({ phase: "connected" });
            }, stableConnectionMs);
          } else {
            this.setStatus({ phase: "connected" });
          }
          resolve(capabilities);
          if (this.interrupted) {
            this.interrupted = false;
            this.reconnectListeners.forEach((handler) => handler());
          }
        } catch (error) {
          rejection = error instanceof Error ? error : new ApplicationError("backendInitializeFailed", "后端初始化失败");
          socket.close();
        }
      });
      socket.addEventListener("close", ({ code }) => {
        clearTimeout(deadline);
        clearTimeout(this.stabilityCheck);
        this.connection = undefined;
        if (this.remote && (
          code === relayDeviceRevokedCloseCode ||
          (rejection instanceof RpcRequestError && rejection.code === BusinessErrorCode.Unauthorized)
        )) {
          this.pairingError = new ApplicationError("remotePairingInvalid", "此设备的配对已失效，请重新配对。");
        }
        const error = this.pairingError ?? rejection ?? this.disconnected();
        reject(error);
        if (this.closed) return;
        if (this.pairingError) {
          this.setStatus({ phase: "error", error });
        } else {
          this.interrupted = true;
          const delay = Math.min(500 * 2 ** this.failures++, 10_000);
          this.retry = setTimeout(() => this.connect(), delay);
          if (this.status.phase !== "reconnecting") this.setStatus({ phase: "reconnecting", attempt: 0 });
        }
        this.onLost(error);
      });
    });
  }
}
