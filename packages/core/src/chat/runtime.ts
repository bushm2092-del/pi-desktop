import {
  createAgentSession,
  createMcpExtension,
  createToolSearchExtension,
  createAgentSessionRuntime,
  getAgentDir,
  type SessionManager,
} from "@earendil-works/pi-coding-agent";
import { createBuiltinPlugins, type BuiltinPluginOptions } from "@pi-desktop/plugins";
import type { ModelSelection, ThinkingLevel } from "@pi-desktop/protocol";
import { readMcpConfig } from "../resources/mcp.js";
import { mcpExposures, sessionMcpConfig } from "../resources/mcp-exposure.js";
import type { Skills } from "../resources/skills.js";
import { sessionResources, sessionSettings } from "../sessions/pi-sessions.js";
import { createModelRuntime, resolveModel } from "./models.js";

export async function createChatRuntime(
  manager: SessionManager,
  cwd: string,
  choice: {
    model?: ModelSelection;
    thinkingLevel?: ThinkingLevel;
  },
  resources: { skills: Skills; projectId: string | null; plugins?: BuiltinPluginOptions },
) {
  const agentDir = getAgentDir();
  const runtime = await createAgentSessionRuntime(
    async ({ cwd, agentDir, sessionManager }) => {
      const settings = sessionSettings(cwd, resources.projectId !== null);
      const mcp = sessionMcpConfig(
        await readMcpConfig(cwd, settings.isProjectTrusted()),
        resources.plugins?.codeModeEnabled ?? false,
      );
      const enabledMcp = mcp.servers.filter(({ config }) => config.enabled !== false);
      const hasMcp = enabledMcp.length > 0;
      const hasDeferredMcp = enabledMcp.some((entry) => mcpExposures(entry).includes("deferred"));
      const extensions = hasMcp ? [createMcpExtension({ loadConfig: () => mcp })] : [];
      if (hasDeferredMcp) extensions.push(createToolSearchExtension());
      const plugins = createBuiltinPlugins(resources.plugins);
      extensions.push(...plugins.extensions);
      const { settingsManager, resourceLoader } = sessionResources(
        cwd,
        settings,
        extensions,
        resources.skills.createOverride(resources.projectId),
      );
      await resourceLoader.reload();
      const modelRuntime = await createModelRuntime();
      const tools = settingsManager.getDefaultTools() ?? ["read", "bash", "edit", "write"];
      const result = await createAgentSession({
        cwd,
        sessionManager,
        settingsManager,
        resourceLoader,
        modelRuntime,
        model: resolveModel(modelRuntime, choice.model),
        thinkingLevel: choice.thinkingLevel,
        tools: [
          ...new Set([
            ...tools,
            ...(hasMcp ? ["mcp__*"] : []),
            ...(hasDeferredMcp ? ["tool_search"] : []),
            ...plugins.tools,
          ]),
        ],
        ...(tools.length === 0 && !extensions.length ? { noTools: "all" as const } : {}),
      });
      return {
        ...result,
        diagnostics: [],
        services: { cwd, agentDir, modelRuntime, settingsManager, resourceLoader, diagnostics: [] },
      };
    },
    { cwd, agentDir, sessionManager: manager },
  );
  try {
    await runtime.session.bindExtensions({});
    return runtime;
  } catch (error) {
    await runtime.dispose();
    throw error;
  }
}
