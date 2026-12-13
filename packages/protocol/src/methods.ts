import { packageMethods } from "./packages.js";
import { extensionMethods } from "./extension-ui.js";
import { z } from "zod";
import { chatQueueModeSchema } from "./chat-lifecycle.js";
import { chatInputImagesSchema } from "./images.js";
import { workspacePreferencesSchema, workspacePreferencesUpdateSchema, workspaceViewSchema } from "./preferences.js";
import { mobilePairingMethods } from "./mobile-pairing.js";
import { browserMethods } from "./browser.js";
import { terminalMethods } from "./terminal.js";
import { modelProviderMethods } from "./model-providers.js";
import { featureMethods } from "./features.js";
import { projectFolderMethods, projectFolderSchema } from "./project-folders.js";
import {
  boardColumnSchema,
  boardTargetSchema,
  reviewConfigSchema,
  messageSchema,
  modelSchema,
  modelSelectionSchema,
  projectSchema,
  thinkingLevelSchema,
  threadSchema,
} from "./entities.js";

const empty = z.object({});
const idParam = z.object({ id: z.string() });
const defaultModelSchema = modelSchema.extend({ thinkingLevel: thinkingLevelSchema.optional() });
const modelDefaultsChange = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("model"), model: modelSelectionSchema }),
  z.object({
    kind: z.literal("thinking"),
    model: modelSelectionSchema,
    thinkingLevel: thinkingLevelSchema.nullable(),
  }),
]);
const chatInput = z.object({
  threadId: z.string(),
  text: z.string().trim().min(1),
  images: chatInputImagesSchema.optional(),
  references: z.array(z.string().min(1).max(4096)).max(20).optional(),
});

/** 业务方法表：参数和返回值在这里统一声明，客户端和服务端共用。 */
export const methods = {
  ...packageMethods,
  ...extensionMethods,
  "system.initialize": {
    params: z.object({ token: z.string().min(1), nativeFolderToken: z.string().max(128).optional() }),
    result: z.object({ nativeFolders: z.boolean() }),
  },
  ...mobilePairingMethods,
  "settings.get": { params: empty, result: workspacePreferencesSchema },
  "settings.update": { params: workspacePreferencesUpdateSchema, result: workspacePreferencesSchema },
  "workspace.get": { params: empty, result: workspaceViewSchema },
  "workspace.update": { params: workspaceViewSchema.partial(), result: empty },
  "projects.list": { params: empty, result: z.array(projectSchema) },
  "projects.create": {
    params: z.object({ name: z.string().trim().min(1), path: z.string().min(1), folder: projectFolderSchema.optional() }),
    result: projectSchema,
  },
  "projects.update": {
    params: z.object({
      id: z.string(),
      name: z.string().trim().min(1).optional(),
      pinned: z.boolean().optional(),
      partition: z.string().nullable().optional(),
    }),
    result: projectSchema,
  },
  "projects.remove": { params: idParam, result: z.object({}) },
  "projects.reorder": { params: z.object({ ids: z.array(z.string()).max(10000) }), result: z.object({}) },
  "projects.reveal": { params: idParam, result: z.object({}) },
  "partitions.list": { params: empty, result: z.array(z.string()) },
  "folders.pick": {
    params: empty,
    /** 用户取消选择时返回 `null`。 */
    result: z.object({ path: z.string().nullable() }),
  },
  "threads.list": {
    params: empty,
    result: z.array(threadSchema.extend({ running: z.literal(true).optional() })),
  },
  "threads.markRead": {
    params: z.discriminatedUnion("scope", [
      z.object({ scope: z.literal("thread"), threadId: z.string().min(1), version: z.number().int().positive() }),
      z.object({ scope: z.literal("all") }),
    ]),
    result: empty,
  },
  "threads.create": {
    params: z.object({ projectId: z.string().nullable(), boardColumn: boardColumnSchema.optional(), review: reviewConfigSchema.optional() })
      .refine(p => !p.review || !!p.boardColumn),
    result: threadSchema,
  },
  "threads.review": {
    params: z.object({
      id: z.string().min(1),
      revision: z.string().nullable(),
      action: z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("configure"), config: reviewConfigSchema }),
        z.object({ kind: z.literal("run") }),
        z.object({ kind: z.literal("stop") }),
        z.object({ kind: z.literal("approve") }),
        z.object({ kind: z.literal("return"), text: z.string().trim().min(1).max(4000) }),
      ]),
    }),
    result: empty,
  },
  "threads.placeOnBoard": {
    params: z.object({ id: z.string().min(1), target: boardTargetSchema.nullable() }),
    result: empty,
  },
  "threads.update": {
    params: z.object({
      id: z.string(),
      title: z.string().trim().min(1).optional(),
      pinned: z.boolean().optional(),
      archived: z.boolean().optional(),
    }),
    result: threadSchema,
  },
  "threads.delete": { params: idParam, result: z.object({}) },
  "threads.history": {
    params: z.object({
      threadId: z.string(),
      limit: z.number().int().min(1).max(100),
      from: z.string().min(1).optional(),
    }),
    result: z.object({
      messages: z.array(messageSchema),
      earlier: z.array(z.object({
        id: z.string(),
        entryId: z.string(),
        replyEntryId: z.string().optional(),
        prompt: z.string(),
        response: z.string().optional(),
        createdAt: z.number(),
        lastAt: z.number(),
      })),
    }),
  },
  "threads.messages": { params: z.object({ threadId: z.string() }), result: z.array(messageSchema) },
  "threads.model": { params: z.object({ threadId: z.string() }), result: modelSchema.nullable() },
  "models.list": { params: z.object({ threadId: z.string().optional() }), result: z.array(modelSchema) },
  "models.default": {
    params: z.object({ projectId: z.string().nullable() }),
    result: defaultModelSchema.nullable(),
  },
  "models.updateDefault": {
    params: z.object({ projectId: z.string().nullable(), change: modelDefaultsChange }),
    result: defaultModelSchema.nullable(),
  },
  "chat.send": {
    params: chatInput.extend({
      model: modelSelectionSchema.optional(),
      thinkingLevel: thinkingLevelSchema.optional(),
    }),
    result: z.object({ userMessage: messageSchema, assistantMessage: messageSchema }),
  },
  "chat.enqueue": {
    params: chatInput.extend({ mode: chatQueueModeSchema }),
    result: empty,
  },
  "chat.stop": { params: z.object({ threadId: z.string() }), result: z.object({}) },
  ...modelProviderMethods,
  ...browserMethods,
  ...terminalMethods,
  ...featureMethods,
  ...projectFolderMethods,
} as const;

export type MethodName = keyof typeof methods;
export type MethodParams<M extends MethodName> = z.input<(typeof methods)[M]["params"]>;
export type MethodResult<M extends MethodName> = z.infer<(typeof methods)[M]["result"]>;
