import type { CompatibleApi, MethodParams, MethodResult } from "@pi-desktop/protocol";
import { createModelRuntime } from "../chat/models.js";
import { CoreError } from "../errors.js";
import { isBuiltinProvider } from "./catalog.js";
import { configuredProviders, readProviderConfig } from "./config.js";

type Discovery = MethodParams<"models.discover">;
type Catalog = MethodResult<"models.discover">;
const maxBodyBytes = 4 * 1024 * 1024;

function discoveryFailed() {
  return new CoreError("Conflict", "无法获取模型列表", "modelDiscoveryFailed");
}

function asRecord(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function capacity(...values: unknown[]) {
  return values.find(
    (value): value is number => typeof value === "number" && Number.isSafeInteger(value) && value > 0,
  );
}

function parseCatalog(value: unknown, api: CompatibleApi): Catalog {
  const listing = asRecord(value);
  const gemini = api === "google-generative-ai";
  const models = gemini ? listing?.models : listing?.data;
  const mappedModels = !gemini && asRecord(listing?.models);
  const entries: [string | undefined, unknown][] = Array.isArray(models)
    ? models.map((model) => [undefined, model])
    : mappedModels
      ? Object.entries(mappedModels)
      : [];
  if (!Array.isArray(models) && !mappedModels) throw discoveryFailed();
  const result = new Map<string, Catalog[number]>();
  for (const [key, value] of entries) {
    const entry = asRecord(value);
    if (!entry) continue;
    if (
      gemini &&
      Array.isArray(entry.supportedGenerationMethods) &&
      !entry.supportedGenerationMethods.includes("generateContent")
    )
      continue;
    const rawId = gemini ? entry.name : (key ?? entry.id);
    if (typeof rawId !== "string") continue;
    const id = (gemini ? rawId.replace(/^models\//, "") : rawId).trim();
    if (!id || id.length > 256 || result.has(id)) continue;
    const name = [entry.displayName, entry.display_name, gemini ? undefined : entry.name].find(
      (value): value is string => typeof value === "string" && !!value.trim(),
    );
    const modalities = entry.input ?? entry.inputModalities ?? asRecord(entry.architecture)?.input_modalities;
    const input = Array.isArray(modalities)
      ? Array.from(
          new Set(modalities.filter((item): item is "text" | "image" => item === "text" || item === "image")),
        )
      : [];
    result.set(id, {
      id,
      name: (name ?? id).trim().slice(0, 128),
      contextWindow: capacity(
        entry.contextWindow,
        entry.context_window,
        entry.context_length,
        entry.max_input_tokens,
        entry.inputTokenLimit,
        asRecord(entry.limit)?.context,
      ),
      maxTokens: capacity(
        entry.maxOutputTokens,
        entry.max_output_tokens,
        entry.maxTokens,
        entry.max_tokens,
        entry.outputTokenLimit,
        asRecord(entry.limit)?.output,
        asRecord(entry.top_provider)?.max_completion_tokens,
      ),
      input: input.length ? input : undefined,
    });
    if (result.size === 512) break;
  }
  return [...result.values()];
}

async function readListing(response: Response) {
  const reader = response.body?.getReader();
  try {
    if (!reader || Number(response.headers.get("content-length")) > maxBodyBytes) throw discoveryFailed();
    const decoder = new TextDecoder();
    let text = "";
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + decoder.decode()) as unknown;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) throw discoveryFailed();
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader?.cancel().catch(() => {});
  }
}

function endpoint(baseUrl: string, api: CompatibleApi) {
  const url = new URL(baseUrl);
  const path = url.pathname.replace(/\/+$/, "");
  url.pathname = api === "anthropic-messages" ? `${path.replace(/\/v1$/, "")}/v1/models` : `${path}/models`;
  if (api === "anthropic-messages") url.searchParams.set("limit", "512");
  if (api === "google-generative-ai") url.searchParams.set("pageSize", "512");
  return url;
}

async function configuredKey({ savedProvider, baseUrl, api }: Discovery, signal: AbortSignal) {
  if (!savedProvider || isBuiltinProvider(savedProvider.id)) return;
  const { id, revision } = savedProvider;
  const config = readProviderConfig();
  if (!config.readable || config.revision !== revision) return;
  const providers = configuredProviders(config.raw);
  const provider = Object.hasOwn(providers, id) ? providers[id] : undefined;
  // A saved credential belongs to the exact saved destination and protocol.
  if (provider?.baseUrl?.trim() !== baseUrl || provider.api !== api || provider.apiKey?.startsWith("!"))
    return;
  const runtime = await createModelRuntime({ signal });
  if (readProviderConfig().revision !== revision) return;
  const stored = (await runtime.listCredentials({ signal })).find(({ providerId }) => providerId === id);
  if (stored?.type === "oauth") return;
  return (await runtime.getAuth(id, { signal }))?.auth.apiKey;
}

export async function discoverProviderModels(input: Discovery): Promise<Catalog> {
  const signal = AbortSignal.timeout(10_000);
  try {
    const key = input.apiKey ?? (await configuredKey(input, signal));
    const headers = new Headers({ accept: "application/json" });
    if (input.api === "anthropic-messages") {
      headers.set("anthropic-version", "2023-06-01");
      if (key) headers.set("x-api-key", key);
    } else if (input.api === "google-generative-ai") {
      if (key) headers.set("x-goog-api-key", key);
    } else if (key) {
      headers.set("authorization", `Bearer ${key}`);
    }
    const response = await fetch(endpoint(input.baseUrl, input.api), { headers, redirect: "error", signal });
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 401 || response.status === 403)
        throw new CoreError("Conflict", "接口拒绝了获取模型列表的请求", "modelDiscoveryUnauthorized");
      throw discoveryFailed();
    }
    return parseCatalog(await readListing(response), input.api);
  } catch (error) {
    if (error instanceof CoreError) throw error;
    throw discoveryFailed();
  }
}
