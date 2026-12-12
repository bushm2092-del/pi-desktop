import { z } from "zod";
import { messageSchema, threadSchema } from "./entities.js";
import { fileLocationSchema, openApplicationIdSchema, openApplicationSchema } from "./open-application.js";

const empty = z.object({});
const thread = z.object({ threadId: z.string() });
const project = z.object({ projectId: z.string().nullable() });
const projectResources = project.extend({ threadId: z.string().optional() });
const integrationScope = z.enum(["user", "project"]);
const mcpScope = z.enum(["global", "project"]);
const mcpExposure = z.enum(["direct", "codemode", "deferred", "hidden"]);
export const skillNamePattern = "[a-z0-9]+(?:-[a-z0-9]+)*";
export const mcpNamePattern = "[A-Za-z0-9_\\-]+";
const addMcpConnection = z.discriminatedUnion("transport", [
  z.object({
    transport: z.literal("stdio"),
    command: z.string().trim().min(1).max(4096).refine((value) => !value.includes("\0")),
    args: z.array(z.string().max(4096).refine((value) => !value.includes("\0"))).max(128).optional(),
    env: z.record(z.string().regex(/^[^=\0\r\n]+$/), z.string().refine((value) => !value.includes("\0"))).optional(),
  }),
  z.object({
    transport: z.literal("http"),
    url: z.url({ protocol: /^https?$/ }).max(4096),
    headers: z.record(z.string().regex(/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/), z.string().regex(/^[^\0\r\n]*$/)).optional(),
  }),
]);
const selection = thread.extend({ entryId: z.string().min(1) });
const fileScope = z.object({
  projectId: z.string().nullable(),
  threadId: z.string().optional(),
});
const projectPath = fileScope.extend({
  path: z
    .string()
    .max(4096)
    .regex(/^[^\u0000]*$/u),
});
const fileEntry = z.object({ name: z.string(), path: z.string(), directory: z.boolean() });
const fileRevision = z.string().regex(/^[a-f0-9]{64}$/u);

export const maxFileEditBytes = 256 * 1024;
export const presentationChunkBytes = 384 * 1024;
export const maxPresentationBytes = 32 * 1024 * 1024;

export const exportFormatSchema = z.enum(["markdown", "html", "jsonl"]);
export type ExportFormat = z.infer<typeof exportFormatSchema>;

export const featureMethods = {
  "threads.createSideChat": {
    params: thread.extend({ entryId: z.string().min(1).optional() }),
    result: threadSchema,
  },
  "threads.replace": {
    params: thread.extend({targetId:z.string().min(1).optional(), forkBefore:z.string().min(1).optional()})
      .refine(input => !(input.targetId && input.forkBefore)),
    result: z.object({cancelled: z.boolean()}),
  },
  "threads.fork": {
    params: selection,
    result: threadSchema.nullable(),
  },
  "threads.clone": { params: thread, result: threadSchema.nullable() },
  "threads.tree": {
    params: thread,
    result: z.array(z.object({
      entryId: z.string(),
      parentId: z.string().nullable(),
      role: z.enum(["user", "assistant"]),
      text: z.string(),
      active: z.boolean(),
    })),
  },
  "threads.navigate": { params: selection, result: z.object({ draft: z.string().optional() }) },
  "threads.reload": { params: thread, result: empty },
  "threads.compact": {
    params: thread.extend({ instructions: z.string().trim().max(10000).optional() }),
    result: z.object({ canceled: z.boolean() }),
  },
  "chat.regenerate": {
    params: selection.extend({
      text: z.string().trim().min(1).optional(),
    }),
    result: z.object({ thread: threadSchema, userMessage: messageSchema, assistantMessage: messageSchema }).nullable(),
  },
  "threads.usage": {
    params: thread,
    result: z.object({
      calls: z.number().int().nonnegative(),
      reasoning: z.number().nonnegative().optional(),
      total: z.number(),
      input: z.number(),
      output: z.number(),
      cacheRead: z.number().nonnegative().optional(),
      cacheWrite: z.number().nonnegative().optional(),
      cacheHitRate: z.number().min(0).max(1).nullable().optional(),
      compactionCount: z.number().int().nonnegative().optional(),
      contextTokens: z.number().nullable(),
      contextWindow: z.number().nullable(),
      compacted: z.boolean(),
    }),
  },
  "threads.export": {
    params: thread.extend({ format: exportFormatSchema, native: z.boolean().optional() }),
    result: z.object({ filename: z.string(), content: z.string().optional(), canceled: z.boolean() }),
  },
  "threads.move": { params: thread.extend(project.shape), result: threadSchema },
  "threads.reorder": { params: z.object({ ids: z.array(z.string()).max(10000) }), result: empty },
  "threads.archiveMany": { params: z.object({ ids: z.array(z.string()).max(10000) }), result: empty },
  "files.list": {
    params: projectPath,
    result: z.array(fileEntry),
  },
  "files.root": { params: fileScope, result: z.object({ path: z.string() }) },
  "files.search": {
    params: fileScope.extend({
      query: z.string().trim().min(1).max(256),
      includeHidden: z.boolean().optional(),
    }),
    result: z.object({
      entries: z.array(fileEntry.extend({ relativePath: z.string() })),
      limited: z.boolean(),
    }),
  },
  "files.reveal": { params: projectPath, result: empty },
  "files.openTargets": {
    params: empty,
    result: z.object({ apps: z.array(openApplicationSchema), preferred: openApplicationIdSchema.nullable() }),
  },
  "files.openIn": {
    params: projectPath.extend({ app: openApplicationIdSchema, location: fileLocationSchema.optional() }),
    result: empty,
  },
  "files.resolve": { params: projectPath, result: z.object({ path: z.string() }) },
  "files.saveAs": { params: projectPath, result: z.object({ canceled: z.boolean() }) },
  "files.read": {
    params: projectPath,
    result: z.object({
      content: z.string(),
      truncated: z.boolean(),
      image: z.enum(["image/png", "image/jpeg", "image/gif", "image/webp"]).optional(),
      revision: fileRevision.optional(),
    }),
  },
  "files.readPresentation": {
    params: projectPath.extend({
      offset: z.number().int().min(0).max(maxPresentationBytes),
      revision: fileRevision.optional(),
    }),
    result: z.object({ content: z.string(), size: z.number().int().min(1).max(maxPresentationBytes), revision: fileRevision }),
  },
  "files.write": {
    params: projectPath.extend({ content: z.string().max(maxFileEditBytes), revision: fileRevision }),
    result: z.object({ revision: fileRevision }),
  },
  "skills.list": {
    params: projectResources,
    result: z.object({
      skills: z.array(
        z.object({
          name: z.string(),
          description: z.string(),
          scope: z.enum(["user", "project"]),
          enabled: z.boolean(),
          filePath: z.string(),
          disableModelInvocation: z.boolean(),
        }),
      ),
      diagnostics: z.array(z.string()),
      projectTrusted: z.boolean(),
    }),
  },
  "extensions.activate": { params: thread, result: empty },
  "extensions.bindings": {
    params: thread,
    result: z.object({ shortcuts: z.array(z.string()), completions: z.array(z.string()) }),
  },
  "extensions.shortcut": {
    params: thread.extend({ key: z.string().min(1) }),
    result: z.object({ handled: z.boolean() }),
  },
  "extensions.complete": {
    params: thread.extend({ name: z.string().min(1), prefix: z.string() }),
    result: z.array(z.object({ value: z.string(), label: z.string(), description: z.string().optional() })),
  },
  "composer.commands": {
    params: projectResources,
    result: z.array(z.object({
      name: z.string(),
      description: z.string(),
      argumentHint: z.string().optional(),
    })),
  },
  "projects.trust": {
    params: projectResources.extend({ trusted: z.boolean().optional() }),
    result: z.object({ cwd: z.string(), trusted: z.boolean() }),
  },
  "skills.setEnabled": {
    params: projectResources.extend({ name: z.string().min(1), enabled: z.boolean() }),
    result: empty,
  },
  "skills.add": {
    params: projectResources.extend({
      scope: integrationScope,
      name: z.string().trim().max(64).regex(new RegExp(`^${skillNamePattern}$`)),
      description: z.string().trim().min(1).max(1024),
      content: z.string().max(256_000).refine((value) => value.trim().length > 0),
    }),
    result: empty,
  },
  "mcp.list": {
    params: projectResources,
    result: z.object({
      servers: z.array(
        z.object({
          name: z.string(),
          scope: mcpScope,
          transport: z.enum(["stdio", "http"]),
          enabled: z.boolean(),
          exposure: mcpExposure,
          status: z.enum(["ready", "failed", "disabled", "hidden", "codemodeDisabled", "auth"]),
          tools: z.array(z.string()),
        }),
      ),
      invalid: z.boolean(),
      projectTrusted: z.boolean(),
    }),
  },
  "mcp.setEnabled": {
    params: projectResources.extend({ name: z.string().min(1), enabled: z.boolean(), scope: mcpScope.optional() }),
    result: empty,
  },
  "mcp.add": {
    params: projectResources.extend({
      scope: integrationScope,
      name: z.string().trim().max(64).regex(new RegExp(`^${mcpNamePattern}$`)).refine((name) => name !== "__proto__"),
      connection: addMcpConnection,
      exposure: mcpExposure.exclude(["hidden"]).optional(),
    }),
    result: empty,
  },
} as const;
