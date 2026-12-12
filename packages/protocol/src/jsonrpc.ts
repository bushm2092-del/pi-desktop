import { z } from "zod";

export const maxRpcPayloadBytes = 1024 * 1024;

/** JSON-RPC 2.0 标准错误码。 */
export const JsonRpcErrorCode = {
  ParseError: -32700,
  InvalidRequest: -32600,
  MethodNotFound: -32601,
  InvalidParams: -32602,
  InternalError: -32603,
} as const;

/** 项目自定义的业务错误码，落在规范保留给实现的 -32000 ~ -32099 区间。 */
export const BusinessErrorCode = {
  NotFound: -32001,
  Conflict: -32002,
  RunInProgress: -32003,
  Unauthorized: -32004,
  Unavailable: -32005,
  InvalidDirectory: -32006,
  ModelUnavailable: -32007,
} as const;

const id = z.union([z.string(), z.number()]);

export const jsonRpcRequestSchema = z.strictObject({
  jsonrpc: z.literal("2.0"),
  id: id.nullable(),
  method: z.string(),
  params: z.unknown().optional(),
});

export const jsonRpcNotificationSchema = z.strictObject({
  jsonrpc: z.literal("2.0"),
  method: z.string(),
  params: z.unknown().optional(),
});

export const jsonRpcErrorSchema = z.object({
  code: z.number(),
  message: z.string(),
  data: z.unknown().optional(),
});

export const jsonRpcResponseSchema = z.union([
  z.strictObject({
    jsonrpc: z.literal("2.0"),
    id: id.nullable(),
    result: z.custom<unknown>((value) => value !== undefined),
  }),
  z.strictObject({ jsonrpc: z.literal("2.0"), id: id.nullable(), error: jsonRpcErrorSchema }),
]);

/** 入站消息：请求、通知、响应三选一，入口统一校验。 */
export const jsonRpcMessageSchema = z.union([
  jsonRpcResponseSchema,
  jsonRpcRequestSchema,
  jsonRpcNotificationSchema,
]);

export type JsonRpcId = z.infer<typeof id>;
export type JsonRpcRequest = z.infer<typeof jsonRpcRequestSchema>;
export type JsonRpcNotification = z.infer<typeof jsonRpcNotificationSchema>;
export type JsonRpcResponse = z.infer<typeof jsonRpcResponseSchema>;
export type JsonRpcError = z.infer<typeof jsonRpcErrorSchema>;
export type JsonRpcMessage = z.infer<typeof jsonRpcMessageSchema>;

/** 带错误码的异常，服务端抛出后由分发层转成 JSON-RPC error 响应。 */
export class RpcError extends Error {
  constructor(
    readonly code: number,
    message: string,
    readonly data?: unknown,
  ) {
    super(message);
    this.name = "RpcError";
  }
}
