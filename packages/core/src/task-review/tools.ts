import type { ToolDefinition } from "@earendil-works/pi-coding-agent";
import type { BrowserToolResult } from "@pi-desktop/protocol";
import { Type } from "typebox";
import { z } from "zod";

export function reviewTool<S extends z.ZodType>(
  name: string,
  description: string,
  schema: S,
  run: (args: z.output<S>, signal: AbortSignal) => Promise<string | BrowserToolResult>,
): ToolDefinition {
  const { $schema: _, ...parameters } = z.toJSONSchema(schema, { target: "draft-7" });
  return {
    name,
    label: name,
    description,
    parameters: Type.Unsafe(parameters),
    async execute(_id, args, signal) {
      const result = await run(schema.parse(args), signal ?? new AbortController().signal);
      return {
        content: typeof result === "string" ? [{ type: "text" as const, text: result }] : result.content,
        details: undefined,
      };
    },
  };
}
