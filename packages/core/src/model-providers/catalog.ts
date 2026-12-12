import { builtinProviders } from "@earendil-works/pi-ai/providers/all";
import { getProviderEnvValue } from "@earendil-works/pi-ai/utils/provider-env";
import { ModelRuntime } from "@earendil-works/pi-coding-agent";
import type { BuiltinModelProvider, MethodResult } from "@pi-desktop/protocol";
import { createModelRuntime } from "../chat/models.js";
import { CoreError } from "../errors.js";
import { configuredProviders, editableConfig, readProviderConfig } from "./config.js";

const builtins = new Map(builtinProviders().map((provider) => [provider.id, provider]));
const multiStepApiKey = new Set([
  "amazon-bedrock",
  "cloudflare-ai-gateway",
  "cloudflare-workers-ai",
  "google-vertex",
]);

export function isBuiltinProvider(id: string) {
  return builtins.has(id);
}

export async function builtinModelCatalog(id: string): Promise<MethodResult<"models.providerCatalog">> {
  if (!isBuiltinProvider(id)) throw new CoreError("NotFound", "找不到供应商", "modelProviderReadOnly");
  const runtime = await createModelRuntime();
  return runtime
    .getModels(id)
    .slice(0, 512)
    .map(({ id, name, contextWindow, maxTokens, input }) => ({
      id,
      name: name.trim().slice(0, 128),
      contextWindow,
      maxTokens,
      input: [...input],
    }));
}

export function authenticationMethods(id: string, runtime: ModelRuntime): BuiltinModelProvider["methods"] {
  const available = runtime.getProvider(id)?.auth;
  const methods: BuiltinModelProvider["methods"] = [];
  if (available?.apiKey && isBuiltinProvider(id)) {
    methods.push({
      type: "api_key",
      label: available.apiKey.name,
      interactive: !!available.apiKey.login,
      inline: !!available.apiKey.login && !multiStepApiKey.has(id),
    });
  }
  if (available?.oauth) {
    const callbackHost = getProviderEnvValue("PI_OAUTH_CALLBACK_HOST");
    const localCallback = !callbackHost || ["127.0.0.1", "::1", "localhost"].includes(callbackHost);
    const unavailableReason =
      process.env.PI_OFFLINE !== undefined ? "offline" : localCallback ? undefined : "callback_host";
    methods.push({
      type: "oauth",
      label: available.oauth.loginLabel ?? available.oauth.name,
      interactive: !unavailableReason,
      unavailableReason,
      subscription: !!available.oauth.isSubscription,
    });
  }
  return methods;
}

export async function builtinProviderSettings(
  id: string,
): Promise<MethodResult<"models.builtinProviderSettings">> {
  if (!isBuiltinProvider(id)) throw new CoreError("NotFound", "找不到供应商", "modelProviderReadOnly");
  const { raw, revision, readable } = readProviderConfig();
  const [runtime, defaults] = await Promise.all([
    createModelRuntime(),
    ModelRuntime.create({ modelsPath: null, refreshOnCreate: false }),
  ]);
  if (!readable || runtime.getError())
    throw new CoreError("Conflict", "无法读取 Pi 模型配置", "modelsConfigInvalid");
  if (revision !== readProviderConfig().revision)
    throw new CoreError("Conflict", "模型配置已改变，请重新加载", "modelsConfigChanged");
  const config = configuredProviders(raw)[id];
  const defaultModels = defaults.getModels(id).slice(0, 512);
  const projectModel = ({
    id,
    name,
    contextWindow,
    maxTokens,
    input,
    reasoning,
    thinkingLevelMap,
  }: (typeof defaultModels)[number]) => ({
    id,
    name: name.trim().slice(0, 128),
    configuration: { contextWindow, maxTokens, input: [...input], reasoning, thinkingLevelMap },
  });
  return {
    baseUrl: config?.baseUrl,
    defaultBaseUrl: defaultModels[0]?.baseUrl,
    models: defaultModels.map((model) => projectModel(runtime.getModel(id, model.id) ?? model)),
    defaults: defaultModels.map(projectModel),
    revision,
  };
}

export async function listModelProviders(): Promise<MethodResult<"models.providers">> {
  const { readable, revision, raw } = readProviderConfig();
  try {
    const runtime = await createModelRuntime();
    let custom: ReturnType<typeof configuredProviders> | undefined;
    if (readable && !runtime.getError()) {
      try {
        custom = configuredProviders(raw);
      } catch {
        // Ambiguous JSONC cannot be safely patched, even when Pi can load it.
      }
    }
    const credentials = new Map(
      (await runtime.listCredentials()).map(({ providerId, type }) => [providerId, type]),
    );
    const summary = (id: string) => {
      const auth = runtime.getProviderAuthStatus(id);
      const stored = credentials.get(id);
      const authSource =
        auth.configured && auth.source !== "runtime" && auth.source !== "fallback" ? auth.source : undefined;
      return {
        id,
        authSource,
        hasConfigKey: !!custom?.[id]?.apiKey || undefined,
        stored,
        modelCount: runtime.getModels(id).length,
      };
    };
    return {
      configValid: !!custom,
      revision,
      builtins: [...builtins.values()].map(({ id, name }) => ({
        ...summary(id),
        name: runtime.getProvider(id)?.name ?? name,
        configured: !!custom && Object.hasOwn(custom, id),
        methods: authenticationMethods(id, runtime),
      })),
      custom: custom
        ? Object.entries(custom).flatMap(([id, provider]) =>
            isBuiltinProvider(id)
              ? []
              : [
                  {
                    ...summary(id),
                    name: provider.name ?? id,
                    methods: authenticationMethods(id, runtime),
                    config: editableConfig(provider),
                  },
                ],
          )
        : [],
    };
  } catch {
    throw new CoreError("Conflict", "无法读取 Pi 供应商及认证状态", "modelsConfigInvalid");
  }
}
