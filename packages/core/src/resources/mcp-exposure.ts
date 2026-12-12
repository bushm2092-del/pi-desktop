import type { LoadedMcpConfig, McpServerEntry } from "@earendil-works/pi-coding-agent";

export function mcpExposures({ config }: McpServerEntry) {
  return [...new Set([config.exposure ?? "codemode", ...Object.values(config.toolExposure ?? {})])];
}

export function sessionMcpConfig(config: LoadedMcpConfig, codeModeEnabled: boolean): LoadedMcpConfig {
  return {
    ...config,
    errors: [],
    autoEnableCodemode: false,
    servers: config.servers.flatMap((entry) => {
      const exposures = mcpExposures(entry);
      if (!exposures.some((mode) => mode !== "hidden" && (mode !== "codemode" || codeModeEnabled))) return [];
      if (codeModeEnabled || !exposures.includes("codemode")) return [entry];

      // Pi's tool search can also reach codemode tools, so hide those explicitly when CodeMode is off.
      return [{
        ...entry,
        config: {
          ...entry.config,
          exposure: entry.config.exposure === undefined || entry.config.exposure === "codemode"
            ? "hidden" as const
            : entry.config.exposure,
          toolExposure: Object.fromEntries(
            Object.entries(entry.config.toolExposure ?? {}).map(([name, mode]) => [
              name,
              mode === "codemode" ? "hidden" : mode,
            ]),
          ),
        },
      }];
    }),
  };
}
