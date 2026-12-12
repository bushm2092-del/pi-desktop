import type { ExtensionUI } from "../extensions/ui.js";
import {
  createAgentSession,
  createMcpExtension,
  createToolSearchExtension,
  createAgentSessionRuntime,
  DefaultResourceLoader,
  getAgentDir,
  type AgentSessionRuntime,
  type SessionManager,
} from "@earendil-works/pi-coding-agent";
import { createBuiltinPlugins } from "@pi-desktop/plugins";
import type { RuntimeBinding } from "./runtime-binding.js";
import type { ModelSelection, ThinkingLevel } from "@pi-desktop/protocol";
import { readMcpConfig } from "../resources/mcp.js";
import { mcpExposures, sessionMcpConfig } from "../resources/mcp-exposure.js";
import type { Skills } from "../resources/skills.js";
import { navigateTree } from "../sessions/branch-commands.js";
import { sessionSettings } from "../sessions/pi-sessions.js";
import { createModelRuntime, resolveModel } from "./models.js";

export async function createChatRuntime(
  manager: SessionManager,
  cwd: string,
  choice: {
    model?: ModelSelection;
    thinkingLevel?: ThinkingLevel;
  },
  resources: {
    shutdown(runtime: AgentSessionRuntime): void;
    binding: RuntimeBinding;
    skills: Skills;
  },
) {
  const { binding } = resources;
  const agentDir = getAgentDir();
  const runtime = await createAgentSessionRuntime(
    async ({ cwd, agentDir, sessionManager, sessionStartEvent }) => {
      const initial = sessionManager === manager;
      if (!initial) await binding.enter(sessionManager, sessionStartEvent?.reason ?? "resume");
      const { thread, plugins: options } = binding;
      const settingsManager = sessionSettings(cwd, thread.projectId !== null);
      const mcp = sessionMcpConfig(
        await readMcpConfig(cwd, settingsManager.isProjectTrusted()),
        options.codeModeEnabled,
      );
      const enabledMcp = mcp.servers.filter(({ config }) => config.enabled !== false);
      const hasMcp = enabledMcp.length > 0;
      const hasDeferredMcp = enabledMcp.some((entry) => mcpExposures(entry).includes("deferred"));
      const extensions = hasMcp ? [createMcpExtension({ loadConfig: () => mcp })] : [];
      if (hasDeferredMcp) extensions.push(createToolSearchExtension());
      const plugins = createBuiltinPlugins(options);
      extensions.push(...plugins.extensions);
      const resourceLoader = new DefaultResourceLoader({
        cwd,
        agentDir,
        settingsManager,
        extensionFactories: extensions,
        skillsOverride: resources.skills.createOverride(thread.projectId),
      });
      await resourceLoader.reload();
      const modelRuntime = await createModelRuntime();
      // An explicit SDK allowlist would hide tools registered by third-party extensions.
      const additionalTools = [...plugins.tools, ...(hasDeferredMcp ? ["tool_search"] : [])];
      const result = await createAgentSession({
        cwd,
        sessionManager,
        settingsManager,
        resourceLoader,
        modelRuntime,
        model: initial ? resolveModel(modelRuntime, choice.model) : undefined,
        thinkingLevel: initial ? choice.thinkingLevel : undefined,
        sessionStartEvent,
        tools: additionalTools.length ? additionalTools.map((name) => `+${name}`) : undefined,
      });
      return {
        ...result,
        diagnostics: [],
        services: { cwd, agentDir, modelRuntime, settingsManager, resourceLoader, diagnostics: [] },
      };
    },
    { cwd, agentDir, sessionManager: manager },
  );
  const bind = async () => {
    const { session } = runtime;
    const { ui } = binding;
    const uiContext = await ui.bind(session);
    session.subscribe((event) => {
      if (event.type === "session_info_changed") binding.syncName(event.name);
      if (event.type === "agent_settled") binding.settled(session);
      if (event.type === "message_end" && event.message.role === "custom" && event.message.display) {
        binding.host.changed(binding.thread.id);
      }
    });
    await session.bindExtensions({
      mode: "tui",
      uiContext,
      shutdownHandler: () => resources.shutdown(runtime),
      commandContextActions: {
        waitForIdle: () => session.waitForIdle(),
        newSession: (options) => binding.replace(runtime, () => runtime.newSession(options)),
        switchSession: (path, options) =>
          binding.replace(
            runtime,
            (file, cwdOverride) => runtime.switchSession(file!, { ...options, cwdOverride }),
            path,
          ),
        fork: (entryId, options) => binding.replace(runtime, () => runtime.fork(entryId, options)),
        navigateTree: async (entryId, options) => {
          const result = await navigateTree(session, entryId, options);
          const id = binding.thread.id;
          if (!result.cancelled) binding.host.replaced(id, id, result.editorText);
          return { cancelled: result.cancelled };
        },
        reload: async () => {
          await reloadExtensions(runtime, ui);
          binding.host.registered(binding.thread.id);
        },
      },
      onError: ({ extensionPath, event, error }) => {
        console.error("Pi extension", extensionPath, event, error);
        uiContext.notify(String(error), "error");
      },
    });
    binding.didBind();
  };
  runtime.setRebindSession(bind);
  try {
    await bind();
    return runtime;
  } catch (error) {
    await runtime.dispose();
    throw error;
  }
}

export async function reloadExtensions(runtime: AgentSessionRuntime, ui: ExtensionUI) {
  ui.cancel();
  const { session } = runtime;
  await session.reload({
    beforeSessionStart: async () => {
      ui.clear();
      session.extensionRunner.setUIContext(await ui.bind(session), "tui");
    },
  });
}
