import { join } from "node:path";
import { getAgentDir, type McpServerConfig } from "@earendil-works/pi-coding-agent";
import { createModelRuntime } from "../chat/models.js";
import { CoreError } from "../errors.js";
import { configModule, mcpSaveError } from "./mcp.js";
import { editMcpConfigFile, mcpConfigPath, readMcpConfigFile } from "./mcp-config-file.js";

const sdk = import.meta.resolve("@earendil-works/pi-coding-agent");

async function radiusConfiguration(apply: boolean) {
  const [mcp, { RADIUS_MCP_URL }, { planRadiusMcpServer }] = await Promise.all([
    configModule(),
    import(new URL("core/radius.js", sdk).href) as Promise<{ RADIUS_MCP_URL: string }>,
    import(new URL("core/radius-mcp.js", sdk).href) as Promise<{
      planRadiusMcpServer(provider: string, agentDir: string, cwd: string):
        { name: string; config: McpServerConfig } | undefined;
    }>,
  ]);
  const agentDir = getAgentDir();
  const path = mcpConfigPath(join(agentDir, "mcp.json"));
  const before = readMcpConfigFile(path);
  const { servers, errors } = mcp.loadMcpConfig({ agentDir, cwd: agentDir, projectTrusted: false });
  if (errors.length) throw mcpSaveError(errors);
  const existing = servers.find(({ config }) =>
    "url" in config && config.url.replace(/\/+$/, "") === RADIUS_MCP_URL
  );
  const plan = planRadiusMcpServer("radius", agentDir, agentDir);
  const entry = plan ?? existing;
  if (!entry || !("url" in entry.config)) throw mcpSaveError("Missing Radius MCP configuration");
  const config = entry.config;
  const headers = Object.entries(config.headers ?? {});
  const retained = headers.filter(([header]) => header.toLowerCase() !== "authorization");
  const enabled = !plan && config.enabled !== false && config.exposure === "direct" && headers.length === retained.length;
  if (enabled || !apply) return { enabled };
  const updated = { ...config, enabled: true, exposure: "direct" as const };
  if (config.headers) updated.headers = Object.fromEntries(retained);
  editMcpConfigFile(path, before, (draft) => {
    mcp.addMcpServerConfig(draft, entry.name, updated);
  });
  return { enabled: true };
}

export function radiusSearchStatus() {
  return radiusConfiguration(false);
}

export async function enableRadiusSearch() {
  const runtime = await createModelRuntime();
  if (!(await runtime.listCredentials()).some(({ providerId, type }) => providerId === "radius" && type === "oauth")) {
    throw new CoreError("Conflict", "请先登录 Radius", "modelAuthUnavailable");
  }
  try {
    return await radiusConfiguration(true);
  } catch (error) {
    if (error instanceof CoreError) throw error;
    throw mcpSaveError(error);
  }
}
