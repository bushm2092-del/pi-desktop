import { z } from "zod";

// Only registry names cross this boundary. Sources, versions and installation paths are resolved by Pi.
export const npmName = z
  .string()
  .max(214)
  .regex(/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/);
export const packageKind = z.enum(["extension", "skill", "theme", "prompt"]);
const scope = z.enum(["user", "project"]);
const projectId = z.string().min(1).nullable();
const item = z.object({
  name: npmName,
  version: z.string(),
  description: z.string(),
  author: z.string(),
  date: z.string(),
  kinds: z.array(packageKind),
  monthly: z.number().nullable(),
  origin: z.enum(["pi", "npm"]),
});
const entry = z.object({
  name: npmName,
  scope,
  version: z.string().nullable(),
  pinned: z.boolean(),
  update: z.boolean(),
});
const empty = z.object({});
export const packageMethods = {
  "packages.catalog": {
    params: z.object({ query: z.string().trim().max(100), page: z.number().int().min(0).max(999) }),
    result: z.object({
      items: z.array(item),
      recent: z.array(z.object({ name: npmName, description: z.string() })),
      more: z.boolean(),
      official: z.boolean(),
      registry: z.boolean(),
    }),
  },
  "packages.detail": {
    params: z.object({ name: npmName }),
    result: item
      .omit({ monthly: true, origin: true })
      .extend({ repository: z.string().optional(), readme: z.string() }),
  },
  "packages.downloads": {
    params: z.object({ name: npmName }),
    result: z.array(z.object({ day: z.string(), downloads: z.number() })),
  },
  "packages.installed": {
    params: z.object({ projectId, check: z.boolean() }),
    result: z.object({ trusted: z.boolean(), items: z.array(entry) }),
  },
  "packages.change": {
    params: z.object({ name: npmName, scope, projectId, action: z.enum(["install", "remove", "update"]) }),
    result: empty,
  },
};
export const packageNotifications = {
  "packages.changed": z.object({ projectId }),
  "packages.progress": z.object({
    name: npmName,
    scope,
    projectId,
    action: z.enum(["install", "remove", "update"]),
    running: z.boolean(),
  }),
};
export type PackageItem = z.infer<typeof item>;
export type InstalledPackage = z.infer<typeof entry>;
export type PackageKind = z.infer<typeof packageKind>;
