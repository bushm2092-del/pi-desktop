import { join } from "node:path";
import {
  CONFIG_DIR_NAME,
  getAgentDir,
  ModelRegistry,
  type LoadedMcpConfig,
  type McpServerEntry,
  type McpServerConfig,
  type McpTransportFactory,
} from "@earendil-works/pi-coding-agent";
import type { MethodParams, MethodResult } from "@pi-desktop/protocol";
import { createModelRuntime } from "../chat/models.js";
import { CoreError } from "../errors.js";
import { editMcpConfigFile, mcpConfigPath, readMcpConfigFile } from "./mcp-config-file.js";
import { mcpExposures } from "./mcp-exposure.js";

type McpRow = MethodResult<"mcp.list">["servers"][number];
type ConfigOptions = { agentDir: string; cwd: string; projectTrusted: boolean };
interface McpConnection {
  state: string;
  tools: { name: string }[];
  getClient(): Promise<unknown>;
  close(): Promise<void>;
}

const sdk = import.meta.resolve("@earendil-works/pi-coding-agent");

export async function configModule() {
  return (await import(new URL("extensions/mcp/config.js", sdk).href)) as {
    loadMcpConfig(options: ConfigOptions): LoadedMcpConfig;
    addMcpServerConfig(path: string, name: string, config: McpServerConfig): boolean;
    updateMcpServerConfig(
      path: string,
      name: string,
      patch: { enabled: boolean },
      options: { override: boolean },
    ): void;
  };
}

function runtimeModule() {
  return import(new URL("extensions/mcp/runtime.js", sdk).href) as Promise<{
    createDefaultTransport: McpTransportFactory;
    McpOAuthCredentialStore: new () => object;
    McpServerConnection: new (options: {
      entry: McpServerEntry;
      cwd: string;
      createTransport: McpTransportFactory;
      credentials: object;
      providerToken: (provider: string) => Promise<string | undefined>;
      onTools: () => void;
    }) => McpConnection;
  }>;
}

export async function readMcpConfig(cwd: string, projectTrusted: boolean) {
  return (await configModule()).loadMcpConfig({ cwd, projectTrusted, agentDir: getAgentDir() });
}

function scopeOf(entry: McpServerEntry): McpRow["scope"] {
  return entry.scope === "project" || entry.override ? "project" : "global";
}

const statusRequests = new Map<string, Promise<MethodResult<"mcp.list">>>();

export function listMcp(cwd: string, projectTrusted: boolean, codeModeEnabled: boolean) {
  const key = JSON.stringify([cwd, projectTrusted, codeModeEnabled]);
  const pending = statusRequests.get(key);
  if (pending) return pending;
  const request = probeServers(cwd, projectTrusted, codeModeEnabled).finally(() => {
    if (statusRequests.get(key) === request) statusRequests.delete(key);
  });
  statusRequests.set(key, request);
  return request;
}

async function probeServers(cwd: string, projectTrusted: boolean, codeModeEnabled: boolean): Promise<MethodResult<"mcp.list">> {
  const config = await readMcpConfig(cwd, projectTrusted);
  const invalid = config.errors.length > 0;
  const metadata = { invalid, projectTrusted };
  if (!config.servers.length) {
    return { servers: [], ...metadata };
  }
  const runtime = await runtimeModule();
  const credentials = new runtime.McpOAuthCredentialStore();
  const modelRuntime = await createModelRuntime();
  const modelRegistry = new ModelRegistry(modelRuntime);
  const servers = await Promise.all(
    config.servers.map(async (entry): Promise<McpRow> => {
      const enabled = entry.config.enabled !== false;
      const exposures = mcpExposures(entry);
      const base = {
        name: entry.name,
        scope: scopeOf(entry),
        transport: "url" in entry.config ? "http" : "stdio",
        enabled,
        exposure: entry.config.exposure ?? "codemode",
        tools: [],
      } satisfies Omit<McpRow, "status">;
      if (!enabled) return { ...base, status: "disabled" };
      if (exposures.every((mode) => mode === "hidden")) return { ...base, status: "hidden" };
      if (!codeModeEnabled && exposures.every((mode) => mode === "hidden" || mode === "codemode")) {
        return { ...base, status: "codemodeDisabled" };
      }
      const connection = new runtime.McpServerConnection({
        entry,
        cwd,
        credentials,
        createTransport: runtime.createDefaultTransport,
        providerToken: (provider) => modelRegistry.getApiKeyForProvider(provider),
        onTools: () => {},
      });
      const deadline = setTimeout(() => void connection.close().catch(() => {}), 8_000);
      try {
        await connection.getClient();
        return { ...base, status: "ready", tools: connection.tools.map(({ name }) => name) };
      } catch {
        return { ...base, status: connection.state === "needs-auth" ? "auth" : "failed" };
      } finally {
        clearTimeout(deadline);
        await connection.close().catch(() => {});
      }
    }),
  );
  await modelRuntime.settleCredentialWrites();
  return { servers, ...metadata };
}

export async function setMcpEnabled(
  cwd: string,
  projectTrusted: boolean,
  { name, enabled, scope }: Pick<MethodParams<"mcp.setEnabled">, "name" | "enabled" | "scope">,
) {
  const sdkConfig = await configModule();
  const config = sdkConfig.loadMcpConfig({ cwd, projectTrusted, agentDir: getAgentDir() });
  const entry = config.servers.find((server) => server.name === name);
  if (!entry || (scope && scopeOf(entry) !== scope)) {
    throw new CoreError("NotFound", "MCP 服务器配置不存在", "mcpServerNotFound");
  }
  try {
    const path = mcpConfigPath(entry.override ?? entry.source);
    editMcpConfigFile(path, readMcpConfigFile(path), (draft) => {
      sdkConfig.updateMcpServerConfig(draft, entry.name, { enabled }, { override: Boolean(entry.override) });
    });
  } catch (error) {
    throw mcpSaveError(error);
  }
  statusRequests.clear();
}

type NewMcp = Pick<MethodParams<"mcp.add">, "scope" | "name" | "connection" | "exposure">;

export async function addMcp(cwd: string, { scope, name, connection, exposure = "direct" }: NewMcp) {
  const sdkConfig = await configModule();
  const agentDir = getAgentDir();
  const project = scope === "project";
  const toolNamespace = name.replaceAll("-", "_");
  try {
    const path = mcpConfigPath(join(project ? join(cwd, CONFIG_DIR_NAME) : agentDir, "mcp.json"));
    const before = readMcpConfigFile(path);
    const saved = before === undefined ? {} : JSON.parse(before.replace(/^\uFEFF/, ""));
    const names = Object.keys(saved?.mcpServers ?? {});
    if (project) {
      const global = sdkConfig.loadMcpConfig({ agentDir, cwd, projectTrusted: false });
      names.push(...global.servers.map((server) => server.name));
    }
    if (names.some((existing) => existing.replaceAll("-", "_") === toolNamespace)) {
      throw new CoreError("Conflict", "同名 MCP 服务器已存在", "mcpServerAlreadyExists");
    }
    const { transport: _transport, ...fields } = connection;
    editMcpConfigFile(path, before, (draft) => {
      sdkConfig.addMcpServerConfig(draft, name, { ...fields, exposure });
    });
  } catch (error) {
    if (error instanceof CoreError) throw error;
    throw mcpSaveError(error);
  }
  statusRequests.clear();
}

export function mcpSaveError(error: unknown) {
  const problem = new CoreError("Conflict", "无法保存 Pi 的 MCP 配置", "mcpConfigSaveFailed");
  problem.cause = error;
  return problem;
}
