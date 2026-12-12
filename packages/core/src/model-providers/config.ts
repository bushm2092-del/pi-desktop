import { createHmac, randomBytes, randomUUID } from "node:crypto";
import {
  closeSync,
  constants,
  fstatSync,
  linkSync,
  lstatSync,
  openSync,
  readFileSync,
  renameSync,
} from "node:fs";
import { mkdir, open, unlink } from "node:fs/promises";
import { dirname, join } from "node:path";
import { ModelRuntime, getAgentDir } from "@earendil-works/pi-coding-agent";
import { applyEdits, findNodeAtLocation, modify, parseTree, type JSONPath, type Node } from "jsonc-parser";
import { lock } from "proper-lockfile";
import {
  providerBaseUrl,
  thinkingLevelSchema,
  type CustomModelProvider,
  type MethodParams,
  type ModelConfiguration,
  type ProviderModelEdit,
} from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";

type ConfigModel = ModelConfiguration & { id: string; name?: string };
type ConfigProvider = {
  name?: string;
  api?: string;
  apiKey?: string;
  baseUrl?: string;
  models?: ConfigModel[];
  modelOverrides?: Record<string, ModelConfiguration & { name?: string }>;
};
type ConfigDocument = { providers: Record<string, ConfigProvider> };

const revisionKey = randomBytes(32);
const emptyConfig = '{\n  "providers": {}\n}\n';

function revisionOf(raw: string | undefined) {
  return createHmac("sha256", revisionKey)
    .update(raw ?? "")
    .digest("hex");
}

function readConfig(path: string) {
  let fd: number;
  try {
    if (!lstatSync(path).isFile()) throw new Error("Expected a regular models.json file");
    fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
  try {
    if (!fstatSync(fd).isFile()) throw new Error("Expected a regular models.json file");
    return readFileSync(fd, "utf8");
  } finally {
    closeSync(fd);
  }
}

function conflict() {
  return new CoreError("Conflict", "模型配置已改变，请重新加载", "modelsConfigChanged");
}

function invalid() {
  return new CoreError("Conflict", "Pi 模型配置无效或不可写", "modelsConfigInvalid");
}

function readOnly() {
  return new CoreError("Conflict", "此供应商的配置需要在 Pi 中编辑", "modelProviderReadOnly");
}

function literalApiKey(key: string) {
  return key.replaceAll("$", () => "$$").replace(/^!/, () => "$!");
}

function hasUniqueProperties(node: Node): boolean {
  if (node.type === "object") {
    const properties = node.children ?? [];
    const keys = new Set(properties.map((property) => property.children?.[0]?.value));
    if (keys.size !== properties.length) return false;
  }
  return node.children?.every(hasUniqueProperties) ?? true;
}

function parseConfig(source: string): ConfigDocument {
  const raw = source.replace(/^\uFEFF/, "");
  const tree = parseTree(raw, [], { allowTrailingComma: true });
  // Pi reads the last duplicate key, but JSONC edits would target the first.
  if (!tree || !hasUniqueProperties(tree)) throw invalid();

  // Match the comments, trailing commas, and BOM accepted by Pi's models.json loader.
  return JSON.parse(
    raw
      .replace(/"(?:\\.|[^"\\])*"|\/\/[^\n]*/g, (match) => (match.startsWith('"') ? match : ""))
      .replace(/"(?:\\.|[^"\\])*"|,(\s*[}\]])/g, (match, closing) => closing ?? match),
  );
}

export function editableConfig(provider: ConfigProvider): CustomModelProvider["config"] {
  const models = provider.models ?? [];
  const ids = models.map(({ id }) => id);
  if (
    !providerBaseUrl.safeParse(provider.baseUrl).success ||
    !provider.baseUrl ||
    !ids.every((id) => id.length > 0 && id.length <= 256 && id.trim() === id) ||
    ids.length > 512 ||
    new Set(ids).size !== ids.length
  )
    return undefined;
  return {
    baseUrl: provider.baseUrl,
    api: provider.api,
    models: models.map(({ id, name, contextWindow, maxTokens, input, reasoning, thinkingLevelMap }) => ({
      id,
      name: name ?? "",
      configuration: {
        contextWindow: contextWindow && contextWindow <= Number.MAX_SAFE_INTEGER ? contextWindow : undefined,
        maxTokens: maxTokens && maxTokens <= Number.MAX_SAFE_INTEGER ? maxTokens : undefined,
        input,
        reasoning,
        thinkingLevelMap:
          thinkingLevelMap &&
          Object.fromEntries(
            thinkingLevelSchema.options.flatMap((level) =>
              thinkingLevelMap[level] === undefined ? [] : [[level, thinkingLevelMap[level]]],
            ),
          ),
      },
    })),
  };
}

export function readProviderConfig() {
  const path = join(getAgentDir(), "models.json");
  try {
    const raw = readConfig(path);
    return { path, raw, revision: revisionOf(raw), readable: true as const };
  } catch {
    return { path, raw: undefined, revision: revisionOf(undefined), readable: false as const };
  }
}

export function configuredProviders(raw: string | undefined) {
  return raw === undefined ? {} : parseConfig(raw).providers;
}

type ProviderEdit = MethodParams<"models.saveProvider">;
type BuiltinEdit = MethodParams<"models.saveBuiltinProvider"> & { action: "builtin" };
type ProviderChange =
  ProviderEdit | BuiltinEdit | (MethodParams<"models.removeProvider"> & { action: "remove" });

export async function updateProviderConfig(input: ProviderChange, isBuiltin: (id: string) => boolean) {
  const { path, raw, revision, readable } = readProviderConfig();
  if (!readable) throw invalid();
  if (revision !== input.revision) throw conflict();

  try {
    if (raw !== undefined) await validateConfig(path);
    const providers = configuredProviders(raw);
    const current = Object.hasOwn(providers, input.id) ? providers[input.id] : undefined;
    if (input.action === "add" && (current || isBuiltin(input.id))) {
      throw new CoreError("Conflict", "该供应商 ID 已存在", "modelProviderExists");
    }
    if (input.action === "edit" && (!current || !editableConfig(current) || isBuiltin(input.id))) {
      throw readOnly();
    }
    if (input.action === "remove" && (!current || isBuiltin(input.id))) throw readOnly();

    if (input.action === "builtin") {
      if (!isBuiltin(input.id)) throw readOnly();
      const defaults = await ModelRuntime.create({ modelsPath: null, refreshOnCreate: false });
      const known = new Set(defaults.getModels(input.id).map(({ id }) => id));
      if (input.models.some(({ id }) => !known.has(id))) throw conflict();
    }

    const next = patchConfig(raw ?? emptyConfig, current, input);
    if (next !== (raw ?? emptyConfig)) await saveConfig(path, raw, next);
  } catch (error) {
    if (error instanceof CoreError) throw error;
    throw new CoreError("Conflict", "无法保存 Pi 模型配置", "modelsConfigSaveFailed");
  }
}

function patchConfig(raw: string, current: ConfigProvider | undefined, input: ProviderChange) {
  const bom = raw.startsWith("\uFEFF") ? "\uFEFF" : "";
  let next = bom ? raw.slice(1) : raw;
  const base = ["providers", input.id];
  const set = (path: JSONPath, value: unknown) => {
    next = applyEdits(
      next,
      modify(next, [...base, ...path], value, {
        formattingOptions: { insertSpaces: true, tabSize: 2 },
      }),
    );
  };

  if (input.action === "remove") {
    set([], undefined);
    return bom + next;
  }
  if (input.action === "builtin") {
    patchBuiltinConfig(input, current, set);
    return bom + next;
  }

  if (!current) {
    if (input.models.some(({ previousId }) => previousId !== undefined)) throw conflict();
    set([], {
      name: input.name,
      baseUrl: input.baseUrl,
      api: input.api,
      ...(input.apiKey !== undefined && { apiKey: literalApiKey(input.apiKey) }),
      models: input.models.map(newModelConfig),
    });
    return bom + next;
  }

  set(["name"], input.name);
  set(["baseUrl"], input.baseUrl);
  if (input.api !== undefined) set(["api"], input.api);
  if (input.apiKey !== undefined) set(["apiKey"], literalApiKey(input.apiKey));

  const existing = current.models ?? [];
  const updates = new Map(
    input.models.flatMap((model) =>
      model.previousId === undefined ? [] : [[model.previousId, model] as const],
    ),
  );
  if ([...updates.keys()].some((id) => !existing.some((model) => model.id === id))) throw conflict();

  const currentOrder = existing.flatMap(({ id }) => {
    const update = updates.get(id);
    return update ? [update.id] : [];
  });
  // Work backwards to keep the original array indices valid while removing entries.
  for (let index = existing.length - 1; index >= 0; index--) {
    const model = updates.get(existing[index]!.id);
    if (!model) set(["models", index], undefined);
    else {
      set(["models", index, "id"], model.id);
      set(["models", index, "name"], model.name || undefined);
      if (model.configuration) {
        const original = existing[index]!;
        const configuration = model.configuration;
        for (const field of ["contextWindow", "maxTokens", "input", "reasoning"] as const) {
          if (JSON.stringify(original[field]) !== JSON.stringify(configuration[field]))
            set(["models", index, field], configuration[field]);
        }
        for (const level of thinkingLevelSchema.options) {
          const before = original.thinkingLevelMap?.[level];
          const after = configuration.thinkingLevelMap?.[level];
          if (before !== after) set(["models", index, "thinkingLevelMap", level], after);
        }
      }
    }
  }
  for (const model of input.models) {
    if (model.previousId === undefined) {
      set(["models", -1], newModelConfig(model));
      currentOrder.push(model.id);
    }
  }
  return (
    bom +
    reorderModels(
      next,
      base,
      currentOrder,
      input.models.map(({ id }) => id),
    )
  );
}

function patchBuiltinConfig(
  input: BuiltinEdit,
  current: ConfigProvider | undefined,
  set: (path: JSONPath, value: unknown) => void,
) {
  if (input.baseUrl !== undefined) set(["baseUrl"], input.baseUrl ?? undefined);

  if (input.restoreDefaults) {
    for (const [id, properties] of Object.entries(current?.modelOverrides ?? {})) {
      const remaining = { ...properties };
      for (const key of [
        "name",
        "contextWindow",
        "maxTokens",
        "input",
        "reasoning",
        "thinkingLevelMap",
      ] as const)
        delete remaining[key];
      set(["modelOverrides", id], Object.keys(remaining).length ? remaining : undefined);
    }
  }

  for (const { id, name, configuration } of input.models) {
    if (name !== undefined) set(["modelOverrides", id, "name"], name);
    for (const [key, value] of Object.entries(configuration ?? {}))
      set(["modelOverrides", id, key], value ?? undefined);
  }
}

function newModelConfig({ id, name, configuration }: ProviderModelEdit) {
  return { id, ...(name && { name }), ...configuration };
}

function reorderModels(raw: string, providerPath: JSONPath, current: string[], desired: string[]) {
  if (desired.every((id, index) => id === current[index])) return raw;
  const tree = parseTree(raw, [], { allowTrailingComma: true });
  const entries = tree && findNodeAtLocation(tree, [...providerPath, "models"])?.children;
  if (!entries || entries.length !== current.length) throw invalid();
  const objects = new Map(
    entries.map(({ offset, length }, index) => [current[index], raw.slice(offset, offset + length)]),
  );
  let result = raw;
  // Preserve inline JSONC and the separators between entries.
  for (let index = entries.length - 1; index >= 0; index--) {
    const { offset, length } = entries[index]!;
    result = result.slice(0, offset) + objects.get(desired[index])! + result.slice(offset + length);
  }
  return result;
}

async function validateConfig(path: string) {
  try {
    const runtime = await ModelRuntime.create({ modelsPath: path, refreshOnCreate: false });
    if (runtime.getError()) throw invalid();
  } catch {
    throw invalid();
  }
}

async function saveConfig(path: string, expected: string | undefined, next: string) {
  const directory = dirname(path);
  const temporary = join(directory, `.models.${randomUUID()}.json`);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const file = await open(temporary, "wx", 0o600);
  try {
    try {
      await file.writeFile(next, "utf8");
      await file.sync();
    } finally {
      await file.close();
    }
    await validateConfig(temporary);

    let release: () => Promise<void>;
    try {
      release = await lock(path, { realpath: false });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ELOCKED") throw conflict();
      throw error;
    }
    try {
      // Recheck external edits immediately before committing. A new file uses
      // an exclusive link so even another writer's first save cannot be lost.
      if (readConfig(path) !== expected) throw conflict();
      if (expected !== undefined) renameSync(temporary, path);
      else {
        try {
          linkSync(temporary, path);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === "EEXIST") throw conflict();
          throw error;
        }
      }
    } finally {
      await release().catch(() => {});
    }
  } finally {
    await unlink(temporary).catch(() => {});
  }
}
