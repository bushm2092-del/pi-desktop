import type { ToolActivity } from "@pi-desktop/protocol";

const previewLimit = 16_384;
const sensitiveKey =
  /password|passphrase|secret|token|authorization|credential|api[-_]?key|private[-_]?key|cookie/i;

type ToolInput = NonNullable<ToolActivity["input"]>;

export function toolInput(name: string, args: unknown): ToolInput | undefined {
  if (!args || typeof args !== "object") return;
  const { content, command } = args as Record<string, unknown>;
  const [kind, text] =
    name === "write" && typeof content === "string"
      ? (["file", content] as const)
      : name === "bash" && typeof command === "string"
        ? (["command", command] as const)
        : ([
            "json",
            JSON.stringify(args, (key, value) => (sensitiveKey.test(key) ? "[redacted]" : value), 2),
          ] as const);
  if (!text || text === "{}") return;
  return { kind, text: text.slice(0, previewLimit), truncated: text.length > previewLimit };
}
