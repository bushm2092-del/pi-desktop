import { z } from "zod";

const dialog = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("select"), title: z.string(), options: z.array(z.string()) }),
  z.object({ kind: z.literal("confirm"), title: z.string(), message: z.string() }),
  z.object({ kind: z.literal("input"), title: z.string(), placeholder: z.string().optional() }),
  z.object({ kind: z.literal("editor"), title: z.string(), prefill: z.string().optional() }),
]);

const state = z.object({
  threadId: z.string(),
  columns: z.number().int(),
  header: z.array(z.string()),
  footer: z.array(z.string()),
  screen: z.object({ id: z.string(), lines: z.array(z.string()), overlay: z.boolean() }).optional(),
  editorChoice: z.string().optional(),
  keyboard: z.string().optional(),
  completion: z.string().optional(),
  editor: z.object({ id: z.string(), lines: z.array(z.string()) }).optional(),
  draft: z.object({ id: z.string(), text: z.string() }).optional(),
  title: z.string().optional(),
  hiddenThinking: z.string().optional(),
  expanded: z.boolean().optional(),
  workingVisible: z.boolean(),
  indicator: z.object({ frames: z.array(z.string()).optional(), intervalMs: z.number().optional() }).optional(),
  pending: z.object({ id: z.string(), expiresAt: z.number().optional(), dialog }).optional(),
  status: z.array(z.string()),
  above: z.array(z.string()),
  below: z.array(z.string()),
  working: z.string().optional(),
});

export const extensionMethods = {
  "extensions.editorMode": {
    params: z.object({ threadId: z.string(), id: z.string(), terminal: z.boolean() }),
    result: z.object({}),
  },
  "extensions.key": {
    params: z.object({ threadId: z.string(), id: z.string(), data: z.string().max(128) }),
    result: z.object({ data: z.string().nullable() }),
  },
  "extensions.suggest": {
    params: z.object({
      threadId: z.string(),
      id: z.string(),
      text: z.string(),
      cursor: z.number().int().nonnegative(),
      force: z.boolean(),
    }),
    result: z
      .object({ id: z.string(), items: z.array(z.object({ label: z.string(), description: z.string().optional() })) })
      .nullable(),
  },
  "extensions.applySuggestion": {
    params: z.object({ threadId: z.string(), id: z.string(), index: z.number().int().nonnegative().max(79) }),
    result: z.object({ text: z.string(), cursor: z.number().int().nonnegative() }).nullable(),
  },
  "extensions.input": {
    params: z.object({ threadId: z.string(), id: z.string(), data: z.string().max(1048576).nullable() }),
    result: z.object({ submit: z.string().optional() }),
  },
  "extensions.viewport": {
    params: z.object({
      threadId: z.string(),
      columns: z.number().int().min(12).max(300),
      rows: z.number().int().min(3).max(100),
    }),
    result: z.object({}),
  },
  "extensions.draft": {
    params: z.object({
      threadId: z.string(),
      text: z.string(),
      cursor: z.number().int().nonnegative(),
      ack: z.string().optional(),
    }),
    result: z.object({}),
  },
  "extensions.state": { params: z.object({}), result: z.array(state) },
  "extensions.respond": {
    params: z.object({
      threadId: z.string(),
      id: z.string(),
      value: z.union([z.string(), z.boolean(), z.null()]),
    }),
    result: z.object({ accepted: z.boolean() }),
  },
} as const;

export const extensionNotifications = {
  "extensions.changed": z.object({}),
  "extensions.notify": z.object({
    threadId: z.string(),
    message: z.string(),
    level: z.enum(["info", "warning", "error"]),
  }),
} as const;

export type ExtensionDialog = z.infer<typeof dialog>;
export type ExtensionState = z.infer<typeof state>;
