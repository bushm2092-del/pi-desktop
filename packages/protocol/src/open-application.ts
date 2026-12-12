import { z } from "zod";

export const openApplicationIdSchema = z.enum([
  "finder",
  "explorer",
  "file-manager",
  "cursor",
  "vscode",
  "vscode-insiders",
  "windsurf",
  "zed",
  "intellij",
  "pycharm",
  "webstorm",
  "goland",
  "rustrover",
  "ghostty",
  "kitty",
  "terminal",
  "windows-terminal",
  "command-prompt",
]);

export type OpenApplicationId = z.infer<typeof openApplicationIdSchema>;

export const fileLocationSchema = z.object({
  line: z.int().positive(),
  column: z.int().positive().optional(),
});

export type FileLocation = z.infer<typeof fileLocationSchema>;

export const openApplicationSchema = z.object({
  id: openApplicationIdSchema,
  name: z.string().min(1).max(80),
  kind: z.enum(["file-manager", "editor", "terminal"]),
  icon: z
    .string()
    .max(33 * 1024)
    .regex(/^data:image\/(?:png|svg\+xml);base64,[a-z0-9+/]+={0,2}$/iu)
    .optional(),
});

export type OpenApplication = z.infer<typeof openApplicationSchema>;
