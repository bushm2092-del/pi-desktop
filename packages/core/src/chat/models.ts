import { homedir } from "node:os";
import { getSupportedThinkingLevels, type Api, type Model as PiModel } from "@earendil-works/pi-ai";
import {
  createAgentSession,
  DefaultResourceLoader,
  getAgentDir,
  ModelRuntime,
  SessionManager,
  SettingsManager,
  type CreateModelRuntimeOptions,
} from "@earendil-works/pi-coding-agent";
import type { MethodParams, Model, ModelSelection } from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import type { SessionRecord } from "../repository.js";
import { sessionSettings, sessionSnapshot } from "../sessions/pi-sessions.js";

export function createModelRuntime(options: Pick<CreateModelRuntimeOptions, "signal"> = {}) {
  return ModelRuntime.create({ ...options, allowModelNetwork: false });
}

export async function listModels() {
  const runtime = await createModelRuntime();
  return runtime.getAvailableSnapshot().map(describeModel);
}

export function describeModel(model: PiModel<Api>): Model {
  return {
    provider: model.provider,
    id: model.id,
    name: model.name,
    thinkingLevels: getSupportedThinkingLevels(model),
  };
}

export async function getDefaultModel(projectDirectory?: string) {
  const agentDir = getAgentDir();
  const cwd = projectDirectory ?? homedir();
  const settingsManager = projectDirectory
    ? sessionSettings(cwd)
    : SettingsManager.create(cwd, agentDir, { projectTrusted: false });
  const { model, thinkingLevel } = await getSessionModel(SessionManager.inMemory(cwd), settingsManager);
  return model ? { ...model, thinkingLevel } : null;
}

export async function getThreadModel(record: SessionRecord) {
  const { model } = await getSessionModel(sessionSnapshot(record), sessionSettings(record.cwd, record.projectId !== null));
  return model;
}

async function getSessionModel(sessionManager: SessionManager, settingsManager: SettingsManager) {
  const cwd = sessionManager.getCwd();
  const agentDir = getAgentDir();
  // Let the SDK select the model in memory without loading project resources.
  const { session } = await createAgentSession({
    cwd,
    agentDir,
    settingsManager,
    modelRuntime: await createModelRuntime(),
    sessionManager,
    resourceLoader: new DefaultResourceLoader({ cwd, agentDir, settingsManager }),
    noTools: "all",
  });
  try {
    return {
      model: session.model ? describeModel(session.model) : null,
      thinkingLevel: session.thinkingLevel,
    };
  } finally {
    session.dispose();
  }
}

export function resolveModel(runtime: ModelRuntime, selection: ModelSelection): PiModel<Api>;
export function resolveModel(runtime: ModelRuntime, selection?: ModelSelection): PiModel<Api> | undefined;
export function resolveModel(runtime: ModelRuntime, selection?: ModelSelection) {
  if (!selection) return;
  const model = runtime.getModel(selection.provider, selection.id);
  if (!model || !runtime.hasConfiguredAuth(selection.provider)) {
    throw new CoreError("ModelUnavailable", "所选模型不可用，请检查 Pi 的模型和认证配置", "selectedModelUnavailable");
  }
  return model;
}

export async function saveModelDefaults(change: MethodParams<"models.updateDefault">["change"]) {
  const model = resolveModel(await createModelRuntime(), change.model);
  const settings = SettingsManager.create(homedir(), getAgentDir(), { projectTrusted: false });
  if (change.kind === "model") {
    settings.setDefaultModelAndProvider(model.provider, model.id);
  } else if (change.thinkingLevel === null) {
    settings.removeModelThinkingLevel(model.provider, model.id);
  } else {
    if (!getSupportedThinkingLevels(model).includes(change.thinkingLevel)) {
      throw new CoreError("Conflict", "所选模型不支持此思考强度", "unsupportedThinkingLevel");
    }
    settings.setModelThinkingLevel(model.provider, model.id, change.thinkingLevel);
  }
  await settings.flush();
  if (settings.drainErrors().length) {
    throw new CoreError("Conflict", "无法保存 Pi 默认模型或思考强度", "modelDefaultsSaveFailed");
  }
}
