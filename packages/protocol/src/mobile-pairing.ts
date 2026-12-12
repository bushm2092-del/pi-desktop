import { z } from "zod";
import { relayIssuePairing, relayListDevices, relayRevokeDevice, relayTokenSchema } from "./relay.js";

export const mobileWebUrlSchema = z
  .string()
  .trim()
  .max(1024)
  .refine((value) => {
    const url = URL.parse(value);
    return url?.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  });

export const mobileRelayUrlSchema = z
  .string()
  .trim()
  .max(1024)
  .refine((value) => {
    const url = URL.parse(value);
    return (
      url?.protocol === "wss:" &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  });

const pairStatus = z.strictObject({
  relay: z.enum(["unconfigured", "insecure", "offline", "unsupported", "ready"]),
  webUrl: mobileWebUrlSchema.nullable(),
});

export const mobilePairingMethods = {
  "mobilePairing.setup": {
    params: z.strictObject({}),
    result: z.strictObject({
      relayUrl: mobileRelayUrlSchema.nullable(),
      webUrl: mobileWebUrlSchema.nullable(),
    }),
  },
  "mobilePairing.connect": {
    params: z.strictObject({
      relayUrl: mobileRelayUrlSchema,
      webUrl: mobileWebUrlSchema,
      // Accept requests from desktop versions that still display the old field.
      enrollmentToken: relayTokenSchema.optional(),
    }).transform(({ relayUrl, webUrl }) => ({ relayUrl, webUrl })),
    result: pairStatus,
  },
  "mobilePairing.status": {
    params: z.strictObject({}),
    result: pairStatus,
  },
  "mobilePairing.create": {
    params: z.strictObject({ webUrl: mobileWebUrlSchema }),
    result: relayIssuePairing.result.extend({ relayUrl: z.url({ protocol: /^wss$/ }) }),
  },
  "mobilePairing.devices": {
    params: relayListDevices.params,
    result: relayListDevices.result.nullable(),
  },
  "mobilePairing.revokeDevice": {
    params: relayRevokeDevice.params,
    result: relayRevokeDevice.result,
  },
};
