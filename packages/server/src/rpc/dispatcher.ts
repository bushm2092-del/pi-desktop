import {
  ApplicationError,
  BusinessErrorCode,
  JsonRpcErrorCode,
  RpcError,
  jsonRpcNotificationSchema,
  jsonRpcRequestSchema,
  methods,
} from "@pi-desktop/protocol";
import type {
  JsonRpcError,
  JsonRpcId,
  JsonRpcResponse,
  MethodName,
  MethodParams,
  MethodResult,
} from "@pi-desktop/protocol";

export interface ConnectionState {
  /** 连接标识，终端等随连接存在的资源按它归属。 */
  id: string;
  initialized: boolean;
  nativeFolders?: boolean;
  /** 中转已鉴权，只能使用远端可用的动作。 */
  remote?: boolean;
}

interface RequestContext {
  connection: ConnectionState;
  afterReply: (task: () => void | Promise<void>) => void;
}

export type Handlers = {
  [M in MethodName]: (
    params: MethodParams<M>,
    context: RequestContext,
  ) => MethodResult<M> | Promise<MethodResult<M>>;
};

interface DispatchResult {
  response?: JsonRpcResponse;
  actions: (() => void | Promise<void>)[];
}

function fault(id: JsonRpcId | null, code: number, message: string, data?: unknown): JsonRpcResponse {
  const error: JsonRpcError = { code, message, data };
  return { jsonrpc: "2.0", id, error };
}

export function createDispatcher(handlers: Handlers, logError = console.error) {
  async function dispatch(raw: unknown, connection: ConnectionState): Promise<DispatchResult> {
    const request = jsonRpcRequestSchema.safeParse(raw);
    const actions: DispatchResult["actions"] = [];
    const inputFrame = request.success ? request : jsonRpcNotificationSchema.safeParse(raw);
    if (!inputFrame.success) {
      return { actions, response: fault(null, JsonRpcErrorCode.InvalidRequest, "无效请求") };
    }

    const { method, params } = inputFrame.data;
    const id = request.success ? request.data.id : null;
    const respond = (response: JsonRpcResponse): DispatchResult =>
      request.success ? { response, actions } : { actions };
    if (method === "system.initialize" && !request.success) return { actions };
    if (!Object.hasOwn(methods, method)) {
      return respond(fault(id, JsonRpcErrorCode.MethodNotFound, "未知方法"));
    }

    const name = method as MethodName;
    if (name !== "system.initialize" && !connection.initialized) {
      return respond(fault(id, BusinessErrorCode.Unauthorized, "请先初始化连接"));
    }
    const input = methods[name].params.safeParse(params === undefined ? {} : params);
    if (!input.success) {
      return respond(fault(id, JsonRpcErrorCode.InvalidParams, "参数无效", input.error.issues));
    }

    try {
      const handler = handlers[name] as (value: unknown, context: RequestContext) => unknown;
      const value = await handler(input.data, { connection, afterReply: (task) => actions.push(task) });
      const result = methods[name].result.parse(value);
      return respond({ jsonrpc: "2.0", id, result });
    } catch (error) {
      actions.length = 0;
      if (error instanceof RpcError) {
        return respond(fault(id, error.code, error.message, error.data));
      }
      if (error instanceof CoreError) {
        return respond(fault(id, BusinessErrorCode[error.kind], error.message, { issue: error.issue }));
      }
      if (error instanceof ApplicationError) {
        return respond(fault(id, BusinessErrorCode.Unavailable, error.message, { issue: error.issue }));
      }
      logError(error);
      return respond(fault(id, JsonRpcErrorCode.InternalError, "服务内部错误"));
    }
  }

  return async function receive(frame: string, connection: ConnectionState, send: (frame: string) => void) {
    let raw: unknown;
    try {
      raw = JSON.parse(frame);
    } catch {
      send(JSON.stringify(fault(null, JsonRpcErrorCode.ParseError, "无法解析 JSON")));
      return;
    }

    const batch = Array.isArray(raw);
    const items: unknown[] = Array.isArray(raw) ? raw : [raw];
    if (items.length === 0) {
      send(JSON.stringify(fault(null, JsonRpcErrorCode.InvalidRequest, "无效请求")));
      return;
    }

    const results = await Promise.all(items.map((item) => dispatch(item, connection)));
    const responses = results.flatMap(({ response }) => (response ? [response] : []));
    if (responses.length) send(JSON.stringify(batch ? responses : responses[0]));
    for (const result of results) {
      for (const task of result.actions) void Promise.resolve().then(task).catch(logError);
    }
  };
}
import { CoreError } from "@pi-desktop/core";
