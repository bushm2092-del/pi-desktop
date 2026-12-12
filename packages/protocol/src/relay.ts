import { z } from "zod";
import { ApplicationError } from "./application-issue.js";
import { maxRpcPayloadBytes, type JsonRpcNotification } from "./jsonrpc.js";

export const relayServerIdSchema = z.uuid();
export const relayTokenSchema = z
  .string()
  .min(32)
  .max(128)
  .regex(/^[A-Za-z0-9_-]+$/);
export const relayRegistrationSchema = z.strictObject({
  name: z.string().trim().min(1).max(128),
  agentToken: relayTokenSchema,
  // Older hosts may still send this field during a rolling upgrade.
  enrollmentToken: relayTokenSchema.optional(),
}).transform(({ name, agentToken }) => ({ name, agentToken }));
const relayHostIdentitySchema = z.object({ serverId: relayServerIdSchema });
export const relayRegisteredSchema = relayHostIdentitySchema.extend({
  issuePairing: z.literal(true).optional(),
  manageDevices: z.literal(true).optional(),
});
export const relayIssuePairing = {
  method: "relay.issuePairing",
  params: z.strictObject({}),
  result: z.strictObject({ code: relayTokenSchema, expiresAt: z.number().int().positive() }),
} as const;
export const relayPairingSchema = z.strictObject({ code: relayTokenSchema });
export const relayPairedHostSchema = relayHostIdentitySchema.extend({
  name: z.string().min(1).max(128),
  token: relayTokenSchema,
});

export const relayDeviceRevokedCloseCode = 4403;
const relayDeviceIdSchema = z.string().regex(/^[a-f0-9]{32}$/);
export const relayDevicePlatformSchema = z.enum(["Android", "iPhone", "iPad", "Mac", "Windows", "Linux"]);
export type RelayDevicePlatform = z.infer<typeof relayDevicePlatformSchema>;
export const relayDeviceSchema = z.strictObject({
  id: relayDeviceIdSchema,
  platform: relayDevicePlatformSchema.nullable(),
  pairedAt: z.number().int().positive().nullable(),
  connected: z.boolean(),
});
export const relayListDevices = {
  method: "relay.listDevices",
  params: z.strictObject({}),
  result: z.array(relayDeviceSchema),
} as const;
export const relayRevokeDevice = {
  method: "relay.revokeDevice",
  params: z.strictObject({ deviceId: relayDeviceIdSchema }),
  result: z.strictObject({}),
} as const;

const channel = z.strictObject({ channelId: z.uuid() });
const notice = <M extends string, P extends z.ZodType>(method: M, params: P) =>
  z.strictObject({ jsonrpc: z.literal("2.0"), method: z.literal(method), params });

export const relayNoticeSchema = z.discriminatedUnion("method", [
  notice("relay.open", channel),
  notice("relay.ready", channel),
  notice("relay.close", channel),
  notice("relay.frame", channel.extend({ frame: z.string().max(maxRpcPayloadBytes) })),
]);

type RelayNotice = z.infer<typeof relayNoticeSchema>;

export function relayNotice<M extends RelayNotice["method"]>(
  method: M,
  params: Extract<RelayNotice, { method: M }>["params"],
): JsonRpcNotification {
  return { jsonrpc: "2.0", method, params };
}

export const maxRelayPayloadBytes = maxRpcPayloadBytes * 2 + 4096;

export function relayAddress(value: string) {
  const url = URL.parse(value.trim());
  if (!url || url.username || url.password || url.search || url.hash) {
    throw new ApplicationError("invalidRelayAddress", "请输入不带凭据或查询参数的 WebSocket 中继地址。");
  }
  const loopback = ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname);
  if (url.protocol !== "wss:" && !(url.protocol === "ws:" && loopback)) {
    throw new ApplicationError("insecureRelayAddress", "公网中继使用 wss://，本机测试可以使用 ws://。");
  }
  return url;
}

export function relaySocketUrl(value: string, route: "agent" | "client" | "pair", serverId?: string) {
  const url = relayAddress(value);
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/${route}`;
  if (serverId) url.searchParams.set("serverId", serverId);
  return url.href;
}
