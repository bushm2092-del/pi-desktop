import { packageNotifications } from "./packages.js";
import { extensionNotifications } from "./extension-ui.js";
import { z } from "zod";
import { messageSchema, reasoningBlockSchema, toolActivitySchema } from "./entities.js";
import { terminalNotifications } from "./terminal.js";
import { chatLifecycleSchema } from "./chat-lifecycle.js";

/** 服务端推送：流式输出、完成状态。 */
export const notifications = {
  ...packageNotifications,
  ...extensionNotifications,
  "threads.readChanged": z.object({}),
  "extensions.registered": z.object({ threadId: z.string() }),
  "threads.replaced": z.object({ from: z.string(), threadId: z.string(), draft: z.string().optional() }),
  "threads.boardChanged": z.object({}),
  "threads.changed": z.object({ threadId: z.string() }),
  "models.changed": z.object({}),
  "chat.started": z.object({
    threadId: z.string(),
    userMessage: messageSchema,
    assistantMessage: messageSchema,
    replacesAssistantId: z.string().optional(),
  }),
  "chat.delta": z.object({
    threadId: z.string(),
    messageId: z.string(),
    offset: z.number().int().nonnegative(),
    delta: z.string(),
  }),
  "chat.reasoning": z.object({
    threadId: z.string(),
    messageId: z.string(),
    block: reasoningBlockSchema,
    /** 有此位置时，block.text 只包含从该位置开始的增量。 */
    appendFrom: z.number().int().nonnegative().optional(),
  }),
  "chat.contentReplaced": z.object({
    threadId: z.string(),
    messageId: z.string(),
    revision: z.number().int().positive(),
    content: z.string(),
    reasoning: z.array(reasoningBlockSchema).optional(),
  }),
  "chat.tool": z.object({
    threadId: z.string(),
    messageId: z.string(),
    tool: toolActivitySchema,
  }),
  "chat.lifecycle": z.object({
    threadId: z.string(),
    messageId: z.string(),
    lifecycle: chatLifecycleSchema,
  }),
  "chat.finished": z.object({
    threadId: z.string(),
    message: messageSchema,
    userMessage: messageSchema.optional(),
    continues: z.literal(true).optional(),
  }),
  ...terminalNotifications,
} as const;

export type NotificationName = keyof typeof notifications;
export type NotificationParams<N extends NotificationName> = z.infer<(typeof notifications)[N]>;
