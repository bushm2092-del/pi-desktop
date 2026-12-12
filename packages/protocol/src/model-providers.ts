import { z } from "zod";
import { thinkingLevelSchema } from "./entities.js";

export const compatibleApis = [
  "openai-completions",
  "openai-responses",
  "anthropic-messages",
  "google-generative-ai",
] as const;

export const compatibleApiSchema = z.enum(compatibleApis);
const modelId = z.string().trim().min(1).max(256);
const displayName = z.string().trim().max(128);
const providerId = z.string().min(1).max(256);
const newProviderId = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
const nonemptyValue = z
  .string()
  .min(1)
  .max(8192)
  .refine((value) => value.trim().length > 0);
const revision = z.string().regex(/^[a-f0-9]{64}$/);
const apiKey = nonemptyValue.refine((key) => !/[\u0000-\u001f\u007f]/u.test(key));

export const providerBaseUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => {
    if (!/^https?:\/\//i.test(value) || /[?#\s]/u.test(value)) return false;
    const url = URL.parse(value);
    return !!url?.hostname && !url.username && !url.password;
  });

const editableModel = z.object({ id: modelId, name: displayName });
const tokenCapacity = z.number().positive().max(Number.MAX_SAFE_INTEGER);
const modelConfiguration = z.object({
  contextWindow: tokenCapacity.optional(),
  maxTokens: tokenCapacity.optional(),
  input: z.array(z.enum(["text", "image"])).optional(),
  reasoning: z.boolean().optional(),
  thinkingLevelMap: z.partialRecord(thinkingLevelSchema, z.string().nullable()).optional(),
});
const modelEdit = editableModel.extend({
  previousId: modelId.optional(),
  configuration: modelConfiguration.optional(),
});
const catalogModel = editableModel.extend(
  modelConfiguration.pick({ contextWindow: true, maxTokens: true, input: true }).shape,
);
const builtinSettingsModel = editableModel.extend({ configuration: modelConfiguration });
const modelOverride = z.object({
  id: modelId,
  name: displayName.min(1).optional(),
  configuration: modelConfiguration
    .extend({
      contextWindow: tokenCapacity.nullable().optional(),
      maxTokens: tokenCapacity.nullable().optional(),
    })
    .optional(),
});
const modelEdits = z
  .array(modelEdit)
  .min(1)
  .max(512)
  .superRefine((models, context) => {
    const ids = new Set<string>();
    const previousIds = new Set<string>();
    models.forEach(({ id, previousId }, index) => {
      if (ids.has(id) || (previousId !== undefined && previousIds.has(previousId))) {
        context.addIssue({ code: "custom", path: [index, "id"], message: "Duplicate model ID" });
      }
      ids.add(id);
      if (previousId !== undefined) previousIds.add(previousId);
    });
  });

const providerFields = z.object({
  name: displayName.min(1),
  baseUrl: providerBaseUrl,
  apiKey: apiKey.optional(),
  models: modelEdits,
  revision,
});

const providerEdit = z.discriminatedUnion("action", [
  providerFields.extend({ action: z.literal("add"), id: newProviderId, api: compatibleApiSchema }),
  providerFields.extend({ action: z.literal("edit"), id: providerId, api: compatibleApiSchema.optional() }),
]);

const storedType = z.enum(["api_key", "oauth"]);
const providerSummary = z.object({
  id: z.string(),
  name: z.string(),
  authSource: z.enum(["stored", "environment", "models_json_key", "models_json_command"]).optional(),
  stored: storedType.optional(),
  hasConfigKey: z.boolean().optional(),
  modelCount: z.number().int().nonnegative(),
});

const authenticationMethods = z.array(
  z.object({
    type: storedType,
    label: z.string(),
    interactive: z.boolean(),
    inline: z.boolean().optional(),
    subscription: z.boolean().optional(),
    unavailableReason: z.enum(["offline", "callback_host"]).optional(),
  }),
);
const builtinProvider = providerSummary.extend({
  configured: z.boolean().optional(),
  methods: authenticationMethods,
});

const customProvider = providerSummary.extend({
  methods: authenticationMethods.optional(),
  config: z
    .object({
      baseUrl: z.string(),
      api: z.string().optional(),
      models: z.array(
        z.object({ id: z.string(), name: z.string(), configuration: modelConfiguration.optional() }),
      ),
    })
    .optional(),
});

const promptStep = z.object({
  id: z.uuid(),
  type: z.enum(["text", "secret", "select", "manual_code"]),
  message: z.string(),
  placeholder: z.string().optional(),
  options: z
    .array(z.object({ id: z.string(), label: z.string(), description: z.string().optional() }))
    .optional(),
});

const loginChallenge = z.discriminatedUnion("type", [
  z.object({ type: z.literal("auth_url"), url: z.string() }),
  z.object({ type: z.literal("device_code"), url: z.string(), userCode: z.string() }),
]);

const authSession = z.object({ id: z.uuid() });
const authState = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("pending"),
    prompt: promptStep.optional(),
    challenge: loginChallenge.optional(),
  }),
  z.object({ status: z.enum(["succeeded", "failed", "cancelled", "expired"]) }),
]);

export const modelProviderMethods = {
  "models.radiusSearch.check": {
    params: z.object({}),
    result: z.object({ status: z.enum([
      "disabled", "parallel_free_fast", "parallel_zdr_fast", "parallel_zdr_advanced",
      "sign_in_required", "forbidden", "unavailable",
    ]) }),
  },
  "models.radiusSearch.status": { params: z.object({}), result: z.object({ enabled: z.boolean() }) },
  "models.radiusSearch.enable": { params: z.object({}), result: z.object({ enabled: z.boolean() }) },
  "models.providers": {
    params: z.object({}),
    result: z.object({
      builtins: z.array(builtinProvider),
      custom: z.array(customProvider),
      revision,
      configValid: z.boolean(),
    }),
  },
  "models.saveProvider": { params: providerEdit, result: z.object({}) },
  "models.removeProvider": { params: z.object({ id: providerId, revision }), result: z.object({}) },
  "models.discover": {
    params: z.object({
      baseUrl: providerBaseUrl,
      api: compatibleApiSchema,
      apiKey: apiKey.optional(),
      savedProvider: z.object({ id: providerId, revision }).optional(),
    }),
    result: z.array(catalogModel).max(512),
  },
  "models.providerCatalog": {
    params: z.object({ id: providerId }),
    result: z.array(catalogModel).max(512),
  },
  "models.builtinProviderSettings": {
    params: z.object({ id: providerId }),
    result: z.object({
      baseUrl: z.string().optional(),
      defaultBaseUrl: z.string().optional(),
      models: z.array(builtinSettingsModel).max(512),
      defaults: z.array(builtinSettingsModel).max(512),
      revision,
    }),
  },
  "models.saveBuiltinProvider": {
    params: z
      .object({
        id: providerId,
        revision,
        baseUrl: providerBaseUrl.nullable().optional(),
        restoreDefaults: z.boolean(),
        models: z.array(modelOverride).max(512),
      })
      .refine(({ models }) => new Set(models.map(({ id }) => id)).size === models.length),
    result: z.object({}),
  },
  "models.auth.start": {
    params: authSession.extend({ provider: providerId, type: storedType }),
    result: z.object({}),
  },
  "models.auth.saveKey": { params: z.object({ provider: providerId, apiKey }), result: z.object({}) },
  "models.auth.status": { params: authSession, result: authState },
  "models.auth.answer": {
    params: authSession.extend({ promptId: z.uuid(), value: nonemptyValue }),
    result: z.object({}),
  },
  "models.auth.open": { params: authSession, result: z.object({}) },
  "models.auth.cancel": { params: authSession, result: z.object({}) },
  "models.auth.logout": {
    params: z.object({ provider: providerId, type: storedType }),
    result: z.object({}),
  },
} as const;

export type CompatibleApi = (typeof compatibleApis)[number];
export type BuiltinModelProvider = z.infer<typeof builtinProvider>;
export type CustomModelProvider = z.infer<typeof customProvider>;
export type ModelProviderAuthState = z.infer<typeof authState>;
export type ModelConfiguration = z.infer<typeof modelConfiguration>;
export type ProviderModelEdit = z.infer<typeof modelEdit>;
export type BuiltinModelOverride = z.infer<typeof modelOverride>;
