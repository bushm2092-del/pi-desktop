import { z } from "zod";

export const folderSegmentSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[^./\\\0][^/\\\0]*$/);

export const projectFolderSchema = z.strictObject({
  root: z.number().int().nonnegative(),
  segments: z.array(folderSegmentSchema).max(128),
});

export type ProjectFolder = z.infer<typeof projectFolderSchema>;

export const projectFolderMethods = {
  "folders.roots": {
    params: z.strictObject({}),
    result: z.array(z.object({ root: z.number().int().nonnegative(), name: z.string(), path: z.string() })),
  },
  "folders.list": {
    params: projectFolderSchema,
    result: z.object({ path: z.string(), directories: z.array(folderSegmentSchema) }),
  },
} as const;
