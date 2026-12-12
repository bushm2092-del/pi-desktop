import {
  ApplicationError, jsonRpcMessageSchema,
  methods,
  notifications,
  type JsonRpcError,
  type JsonRpcId,
  type MethodName,
  type MethodParams,
  type MethodResult,
  type NotificationName,
  type NotificationParams,
} from "@pi-desktop/protocol";
import type { Transport } from "./transport";

/** 服务端返回的 JSON-RPC 错误。 */
export class RpcRequestError extends Error {
  constructor(readonly error: JsonRpcError) {
    super(error.message);
    this.name = "RpcRequestError";
  }
  get code() {
    return this.error.code;
  }
}

interface Pending {
  method: MethodName;
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
  timer: ReturnType<typeof setTimeout>;
}

type Handler = (params: never) => void;

/** 业务客户端：请求和响应按 id 关联，通知按名称分发给订阅者。 */
export class RpcClient {
  private nextId = 1;
  private readonly pending = new Map<JsonRpcId, Pending>();
  private readonly listeners = new Map<NotificationName, Set<Handler>>();
  private readonly disconnectListeners = new Set<(error: Error) => void>();

  constructor(private readonly transport: Transport) {
    transport.onMessage((frame) => this.receive(frame));
    transport.onDisconnect((error) => {
      this.rejectPending(error);
      this.disconnectListeners.forEach((handler) => handler(error));
    });
  }

  async request<M extends MethodName>(method: M, params: MethodParams<M>): Promise<MethodResult<M>> {
    const validated = methods[method].params.parse(params);
    const id = this.nextId++;
    return new Promise<MethodResult<M>>((resolve, reject) => {
      const timeout = method === "folders.pick" || method === "threads.export" || method === "threads.compact" || method === "packages.change" || method === "packages.installed"
        ? 310_000 : 60_000;
      const timer = setTimeout(() => this.takePending(id)?.reject(new ApplicationError("requestTimeout", "后端请求超时")), timeout);
      this.pending.set(id, { method, resolve: resolve as (value: unknown) => void, reject, timer });
      void this.transport
        .send(JSON.stringify({ jsonrpc: "2.0", id, method, params: validated }))
        .catch((error) => this.takePending(id)?.reject(error));
    });
  }

  ready() {
    return this.transport.ready();
  }

  readonly getConnectionStatus = () => this.transport.getConnectionStatus();

  readonly subscribeConnectionStatus = (handler: () => void) => this.transport.subscribeConnectionStatus(handler);

  onReconnect(handler: () => void) {
    return this.transport.onReconnect(handler);
  }

  onDisconnect(handler: (error: Error) => void) {
    this.disconnectListeners.add(handler);
    return () => {
      this.disconnectListeners.delete(handler);
    };
  }

  /** 订阅服务端通知，返回取消订阅函数。 */
  on<N extends NotificationName>(name: N, handler: (params: NotificationParams<N>) => void) {
    const set = this.listeners.get(name) ?? new Set<Handler>();
    set.add(handler as Handler);
    this.listeners.set(name, set);
    return () => void set.delete(handler as Handler);
  }

  dispose() {
    this.rejectPending(new ApplicationError("connectionClosed", "连接已关闭"));
    this.disconnectListeners.clear();
    this.transport.close();
  }

  private takePending(id: JsonRpcId) {
    const pending = this.pending.get(id);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending.delete(id);
    return pending;
  }

  private rejectPending(error: Error) {
    for (const id of this.pending.keys()) this.takePending(id)?.reject(error);
  }

  private receive(frame: string) {
    let raw: unknown;
    try {
      raw = JSON.parse(frame);
    } catch {
      return;
    }
    const parsed = jsonRpcMessageSchema.safeParse(raw);
    if (!parsed.success) return;
    const message = parsed.data;

    if ("result" in message || "error" in message) {
      if (message.id === null) return;
      const pending = this.takePending(message.id);
      if (!pending) return;
      if ("error" in message) pending.reject(new RpcRequestError(message.error));
      else {
        const result = methods[pending.method].result.safeParse(message.result);
        if (result.success) pending.resolve(result.data);
        else pending.reject(new ApplicationError("invalidBackendResponse", "后端响应不符合协议"));
      }
      return;
    }

    if ("id" in message) return; // 服务端发起的请求，当前协议还没有。
    if (!Object.hasOwn(notifications, message.method)) return;
    const name = message.method as NotificationName;
    const params = notifications[name].safeParse(message.params);
    if (params.success) this.listeners.get(name)?.forEach((handler) => handler(params.data as never));
  }
}
