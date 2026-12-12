import type { ModelConfiguration, ProviderModelEdit } from "@pi-desktop/protocol";

export interface ModelDraft {
  key: string;
  previousId?: string;
  id: string;
  name: string;
  contextWindow: string;
  maxTokens: string;
  input?: ModelConfiguration["input"];
  reasoning?: boolean;
  thinkingLevelMap?: ModelConfiguration["thinkingLevelMap"];
}

export function modelDraft(model?: ProviderModelEdit, key: string = crypto.randomUUID()): ModelDraft {
  const { contextWindow, maxTokens, ...configuration } = model?.configuration ?? {};
  return {
    id: model?.id ?? "",
    name: model?.name ?? "",
    previousId: model?.previousId,
    key,
    contextWindow: contextWindow === undefined ? "" : String(contextWindow),
    maxTokens: maxTokens === undefined ? "" : String(maxTokens),
    ...configuration,
  };
}

export function tokenCapacity(text: string) {
  const value = text.trim();
  if (!value) return undefined;
  const match = /^(\d+(?:\.\d+)?)\s*([km])?$/i.exec(value);
  if (!match) return NaN;
  const units = match[2]?.toLowerCase();
  const exponent = units === "m" ? 6 : units === "k" ? 3 : 0;
  const tokens = Number(`${match[1]}e${exponent}`);
  return Number.isSafeInteger(tokens) && tokens > 0 ? tokens : NaN;
}

export function modelEdit(model: ModelDraft): ProviderModelEdit {
  const { id, name, previousId, contextWindow, maxTokens, input, reasoning, thinkingLevelMap } = model;
  return {
    id: id.trim(),
    name: name.trim(),
    previousId,
    configuration: {
      contextWindow: tokenCapacity(contextWindow),
      maxTokens: tokenCapacity(maxTokens),
      input,
      reasoning,
      thinkingLevelMap:
        thinkingLevelMap &&
        Object.fromEntries(
          Object.entries(thinkingLevelMap).flatMap(([level, value]) => {
            if (value !== "") return [[level, value]];
            return level === "xhigh" || level === "max" ? [[level, level]] : [];
          }),
        ),
    },
  };
}
