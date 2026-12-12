import { useLingui } from "@lingui/react/macro";
import type { MethodParams } from "@pi-desktop/protocol";
import { Input, formControlClassName } from "@pi-desktop/ui/components/input";
import { Select } from "@pi-desktop/ui/components/select";
import { useId, useState } from "react";
import { mcpExposureLabels } from "./mcp-exposure";

type Connection = MethodParams<"mcp.add">["connection"];
const lines = (value: string) => value.split(/\r?\n/).filter((line) => line.trim());

export function readMcpConnection(form: FormData): Connection | undefined {
  const values = lines(String(form.get("values") ?? ""));
  const entries = new Map<string, string>();
  for (const line of values) {
    const separator = line.indexOf("=");
    if (separator === -1) return;
    const name = line.slice(0, separator).trim();
    if (!name || entries.has(name)) return;
    entries.set(name, line.slice(separator + 1));
  }
  const pairs = entries.size ? Object.fromEntries(entries) : undefined;
  if (form.get("transport") === "http") {
    return { transport: "http", url: String(form.get("url")).trim(), headers: pairs };
  }
  return {
    transport: "stdio",
    command: String(form.get("command")).trim(),
    args: lines(String(form.get("args") ?? "")),
    env: pairs,
  };
}

export function McpConnectionFields() {
  const { t, i18n } = useLingui();
  const transportId = useId();
  const exposureId = useId();
  const [transport, setTransport] = useState<Connection["transport"]>("stdio");
  return (
    <>
      <div className="grid gap-1.5 text-sm">
        <label htmlFor={transportId}>{t`Transport`}</label>
        <Select
          id={transportId}
          name="transport"
          value={transport}
          onValueChange={(value) => setTransport(value as Connection["transport"])}
          options={[
            { value: "stdio", label: "stdio" },
            { value: "http", label: "Streamable HTTP" },
          ]}
        />
      </div>
      <div className="grid gap-1.5 text-sm">
        <label htmlFor={exposureId}>{t`Tool exposure`}</label>
        <Select
          id={exposureId}
          name="exposure"
          defaultValue="direct"
          options={(["direct", "codemode", "deferred"] as const).map((value) => ({
            value,
            label: i18n._(mcpExposureLabels[value]),
          }))}
        />
      </div>
      {transport === "stdio" ? (
        <>
          <label className="grid gap-1.5 text-sm">
            {t`Command`}
            <Input name="command" required maxLength={4096} placeholder="npx" className="font-mono" />
          </label>
          <label className="grid gap-1.5 text-sm">
            {t`Arguments`}
            <textarea
              name="args"
              rows={2}
              placeholder={t`One argument per line`}
              className={formControlClassName({}, "h-auto min-h-14 resize-y py-2 font-mono")}
            />
          </label>
        </>
      ) : (
        <label className="grid gap-1.5 text-sm">
          {t`MCP server URL`}
          <Input name="url" type="url" required maxLength={4096} placeholder="https://example.com/mcp" />
        </label>
      )}
      <label key={transport} className="grid gap-1.5 text-sm">
        {transport === "stdio" ? t`Environment variables (optional)` : t`HTTP headers (optional)`}
        <textarea
          name="values"
          rows={2}
          placeholder={t`One NAME=value per line`}
          spellCheck={false}
          autoComplete="off"
          className={formControlClassName({}, "h-auto min-h-14 resize-y py-2 font-mono")}
        />
      </label>
    </>
  );
}
