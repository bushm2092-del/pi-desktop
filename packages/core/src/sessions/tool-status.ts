import type { ToolActivity } from "@pi-desktop/protocol";

export function finishedToolStatus(
  name: string,
  isError: boolean,
  content: readonly { type: string; text?: string }[],
): ToolActivity["status"] {
  if (!isError) return "done";
  // Pi 1.6 persists cancellation as a tool error. Bash can include output before the abort line.
  const [result] = content;
  const text = content.length === 1 && result?.type === "text" ? result.text?.trimEnd() : undefined;
  if (text === "Operation aborted") return "interrupted";
  if (name === "bash" && (text === "Command aborted" || text?.endsWith("\nCommand aborted"))) {
    return "interrupted";
  }
  return "failed";
}

type ToolFields = Pick<
  ToolActivity,
  "path" | "diff" | "command" | "output" | "patch" | "cwd" | "durationMs" | "exitCode" | "truncated"
>;

interface ToolResult {
  content?: readonly { type: string; text?: string }[];
  details?: unknown;
  structuredContent?: unknown;
  durationMs?: number;
  partial?: boolean;
  isError: boolean;
}

const MAX_OUTPUT = 8_000;
const fileTools = new Set(["read", "edit", "write", "grep", "find", "ls"]);

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

/** 从工具入参里取出文件路径。 */
export function toolPath(args: unknown): string | undefined {
  const { path } = asRecord(args);
  return typeof path === "string" && path ? path : undefined;
}

function editPatch(details: unknown) {
  const { diff } = asRecord(details);
  return typeof diff === "string" ? diff : undefined;
}

/** 统计增删行数：edit 读 Pi 的展示 diff，write 按写入内容计为新增。 */
export function toolDiff(name: string, args: unknown, details: unknown): ToolActivity["diff"] {
  if (name === "edit") {
    const patch = editPatch(details);
    if (patch === undefined) return undefined;
    const lines = patch.split("\n");
    return {
      added: lines.filter((line) => line.startsWith("+")).length,
      removed: lines.filter((line) => line.startsWith("-")).length,
    };
  }
  if (name === "write") {
    const { content } = asRecord(args);
    if (typeof content !== "string") return undefined;
    return { added: content === "" ? 0 : content.replace(/\n$/, "").split("\n").length, removed: 0 };
  }
  return undefined;
}

/** 取工具结果里的文本，过长时保留末尾。 */
export function toolOutput(content: readonly { type: string; text?: string }[] | undefined) {
  const text = content?.flatMap((part) => (part.type === "text" && part.text ? [part.text] : [])).join("\n");
  if (!text) return undefined;
  return text.length > MAX_OUTPUT ? `…${text.slice(-MAX_OUTPUT)}` : text;
}

/** 汇总一个工具调用需要展示的文件、命令、输出和 diff；结果未返回时只有入参部分。 */
export function toolFields(name: string, args: unknown, cwd: string, result?: ToolResult): ToolFields {
  const fields: ToolFields = {};
  if (result?.durationMs !== undefined) fields.durationMs = result.durationMs;
  const path = toolPath(args);
  if (path) fields.path = path;
  const diff = toolDiff(name, args, result?.details);
  if (diff) fields.diff = diff;
  if (name === "edit") {
    const patch = editPatch(result?.details);
    if (patch) fields.patch = patch;
  }
  if (result && !fileTools.has(name)) {
    fields.output = toolOutput(result.content);
    if ((fields.output?.startsWith("…") && fields.output.length === MAX_OUTPUT + 1) ||
      asRecord(asRecord(result.details).truncation).truncated === true ||
      asRecord(result.structuredContent).truncated === true) {
      fields.truncated = true;
    }
  }
  if (name === "bash") {
    fields.cwd = cwd;
    const { command } = asRecord(args);
    if (typeof command === "string" && command) fields.command = command;
    if (result && !result.partial) {
      const { exit_code: exitCode } = asRecord(result.structuredContent);
      if (typeof exitCode === "number" && Number.isInteger(exitCode)) {
        fields.exitCode = exitCode;
      } else if (!result.isError) {
        fields.exitCode = 0;
      } else {
        const match = fields.output?.trimEnd().match(/(?:^|\n)Command exited with code (\d+)$/);
        if (match) fields.exitCode = Number(match[1]);
      }
    }
  }
  return fields;
}
