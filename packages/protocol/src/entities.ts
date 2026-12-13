import { z } from "zod";
import { chatImageSchema } from "./images.js";
import { chatLifecycleSchema } from "./chat-lifecycle.js";

export const projectSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** 本地目录的绝对路径。 */
  path: z.string(),
  pinned: z.boolean(),
  /** 侧栏分区名称，`null` 表示默认分区。 */
  partition: z.string().nullable(),
});

export const boardColumnSchema = z.enum(["todo", "doing", "review", "done", "paused"]);
export type BoardColumn = z.infer<typeof boardColumnSchema>;
export const boardTargetSchema = z.object({
  column: boardColumnSchema,
  anchor: z.object({ id: z.string().min(1), position: z.enum(["before", "after"]) }).optional(),
});
export type BoardTarget = z.infer<typeof boardTargetSchema>;

export const modelSelectionSchema = z.object({
  provider: z.string().min(1),
  id: z.string().min(1),
});
export const reviewConfigSchema = z.object({
  mode: z.enum(["manual", "human", "assist", "auto"]),
  criteria: z.string().trim().max(4000).optional(),
  model: modelSelectionSchema.optional(),
});
export type ReviewConfig = z.infer<typeof reviewConfigSchema>;

export const verdictSchema = z.object({
  decision: z.enum(["approved", "request_changes", "needs_input", "needs_approval", "inconclusive"]),
  summary: z.string().trim().min(1).max(2000),
  evidence: z.string().trim().max(2000),
  correction: z.string().trim().max(2000),
  risk: z.enum(["low", "high", "unknown"]),
}).strict();

export const taskReviewSchema = reviewConfigSchema.extend({
  revision: z.string(),
  phase: z.enum(["idle", "reviewing", "waiting", "repairing", "approved", "interrupted", "limit"]),
  attempts: z.number().int().nonnegative(),
  problem: z.enum(["timeout", "invalid", "size", "failed"]).optional(),
  history: z.array(verdictSchema.extend({
    at: z.number(),
    model: modelSelectionSchema.optional(),
    entryId: z.string().optional(),
  })).max(10),
});
export type TaskReview = z.infer<typeof taskReviewSchema>;

export const threadSchema = z.object({
  id: z.string(),
  review: taskReviewSchema.optional(),
  board: z.object({ column: boardColumnSchema, position: z.number().int().nonnegative() }).optional(),
  parentThreadId: z.string().optional(),
  sourceEntryId: z.string().optional(),
  /** 所属项目，`null` 表示不在项目中的普通聊天。 */
  projectId: z.string().nullable(),
  title: z.string(),
  pinned: z.boolean(),
  archived: z.boolean(),
  updatedAt: z.number(),
  preview: z.string().max(280).optional(),
  unreadVersion: z.number().int().positive().optional(),
});

export const toolActivitySchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(["preparing", "running", "done", "failed", "interrupted"]),
  input: z.object({
    kind: z.enum(["file", "command", "json"]),
    text: z.string().max(16_384),
    truncated: z.boolean(),
  }).optional(),
  revision: z.number().int().positive().optional(),
  parentToolCallId: z.string().optional(),
  /** 工具操作的文件路径（read、edit、write 等）。 */
  path: z.string().optional(),
  /** edit、write 产生的增删行数。 */
  diff: z.object({ added: z.number().int(), removed: z.number().int() }).optional(),
  /** 工具在助手正文中的插入位置，以 UTF-16 长度表示。 */
  offset: z.number().int().nonnegative().optional(),
  /** 本轮 SDK 内容块顺序，用于区分同一正文位置上的工具与思考。 */
  order: z.number().int().nonnegative().optional(),
  /** bash 工具执行的命令。 */
  command: z.string().optional(),
  /** bash 工具的输出（过长时只保留末尾）。 */
  output: z.string().optional(),
  truncated: z.boolean().optional(),
  cwd: z.string().optional(),
  durationMs: z.number().nonnegative().optional(),
  exitCode: z.number().int().optional(),
  /** edit 工具的展示 diff，每行以 `+`、`-` 或空格开头，随后是行号和内容。 */
  patch: z.string().optional(),
});

export const reasoningBlockSchema = z.object({
  order: z.number().int().nonnegative(),
  offset: z.number().int().nonnegative(),
  text: z.string(),
  running: z.boolean(),
  revision: z.number().int().positive().optional(),
});

export const messageUsageSchema = z.object({
  calls: z.number().int().positive(),
  input: z.number().nonnegative(),
  output: z.number().nonnegative(),
  cacheRead: z.number().nonnegative(),
  cacheWrite: z.number().nonnegative(),
  reasoning: z.number().nonnegative().optional(),
  total: z.number().nonnegative(),
});

export const compactionPointSchema = z.object({
  id: z.string(),
  offset: z.number().int().nonnegative(),
  order: z.number().int().nonnegative(),
  createdAt: z.number().optional(),
  tokensBefore: z.number().nonnegative().optional(),
});

export const messageSchema = z.object({
  id: z.string(),
  entryId: z.string().optional(),
  threadId: z.string(),
  role: z.enum(["user", "assistant", "extension"]),
  customType: z.string().optional(),
  content: z.string(),
  /** 最后一次模型回复在 content 中开始的位置，以 UTF-16 长度表示。 */
  finalResponseStart: z.number().int().nonnegative().optional(),
  /** 实时内容发生替换时递增，例如自动重试丢弃失败模型步骤。 */
  contentRevision: z.number().int().nonnegative().optional(),
  images: z.array(chatImageSchema).optional(),
  tools: z.array(toolActivitySchema).optional(),
  reasoning: z.array(reasoningBlockSchema).optional(),
  usage: messageUsageSchema.optional(),
  compactionPoints: z.array(compactionPointSchema).optional(),
  createdAt: z.number(),
  /** 助手消息的生成状态；用户消息恒为 `done`。 */
  status: z.enum(["streaming", "done", "stopped", "failed"]),
  error: z.string().optional(),
  /** 助手消息结束的时间；用来显示“用时”和“你在 N 秒后停止了”。 */
  finishedAt: z.number().optional(),
  /** 本轮是否发生过上下文压缩。 */
  compaction: z.enum(["done", "interrupted"]).optional(),
  lifecycle: chatLifecycleSchema.optional(),
});

export const thinkingLevelSchema = z.enum(["off", "minimal", "low", "medium", "high", "xhigh", "max"]);
export const modelSchema = modelSelectionSchema.extend({
  name: z.string(),
  thinkingLevels: z.array(thinkingLevelSchema),
});

export type Project = z.infer<typeof projectSchema>;
export type Thread = z.infer<typeof threadSchema>;
export type Message = z.infer<typeof messageSchema>;
export type ToolActivity = z.infer<typeof toolActivitySchema>;
export type ReasoningBlock = z.infer<typeof reasoningBlockSchema>;
export type MessageUsage = z.infer<typeof messageUsageSchema>;
export type CompactionPoint = z.infer<typeof compactionPointSchema>;
export type Model = z.infer<typeof modelSchema>;
export type ModelSelection = z.infer<typeof modelSelectionSchema>;
export type ThinkingLevel = z.infer<typeof thinkingLevelSchema>;
