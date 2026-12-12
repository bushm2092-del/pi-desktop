import { z } from "zod";

export const chatQueueModeSchema = z.enum(["steer", "followUp"]);

const queuedMessageSchema = z.object({
  id: z.number().int().positive(),
  mode: chatQueueModeSchema,
  text: z.string(),
  images: z.number().int().nonnegative(),
});

export type QueuedMessage = z.infer<typeof queuedMessageSchema>;

export const chatLifecycleSchema = z.object({
  revision: z.number().int().nonnegative(),
  phase: z.enum(["starting", "model", "tools", "between-steps", "settling", "stopping", "settled"]),
  step: z.number().int().nonnegative(),
  aborted: z.boolean().optional(),
  willRetry: z.boolean().optional(),
  queued: z
    .object({
      steering: z.number().int().nonnegative(),
      followUp: z.number().int().nonnegative(),
      messages: z.array(queuedMessageSchema),
    })
    .optional(),
  model: z
    .object({
      phase: z.enum(["waiting", "text", "thinking", "tool-call", "done", "error"]),
      reason: z.enum(["stop", "length", "toolUse", "error", "aborted", "deferred"]).optional(),
    })
    .optional(),
  retry: z
    .object({
      attempt: z.number().int().positive(),
      maxAttempts: z.number().int().positive(),
      delayMs: z.number().nonnegative(),
    })
    .optional(),
  compaction: z
    .object({
      reason: z.enum(["manual", "threshold", "overflow"]),
      status: z.enum(["running", "done", "failed", "interrupted"]),
      willRetry: z.boolean().optional(),
    })
    .optional(),
  summaryRetry: z
    .object({
      attempt: z.number().int().positive(),
      maxAttempts: z.number().int().positive(),
      delayMs: z.number().nonnegative(),
      running: z.boolean(),
    })
    .optional(),
});

export type ChatLifecycle = z.infer<typeof chatLifecycleSchema>;
