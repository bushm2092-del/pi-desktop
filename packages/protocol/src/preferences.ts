import { z } from "zod";
import { boardColumnSchema, modelSelectionSchema, reviewConfigSchema, thinkingLevelSchema } from "./entities.js";

export const appLocaleSchema = z.enum(["en", "zh-CN"]);
export const localePreferenceSchema = z.union([z.literal("system"), appLocaleSchema]);
export type AppLocale = z.infer<typeof appLocaleSchema>;
export type LocalePreference = z.infer<typeof localePreferenceSchema>;

const taskDefaultsSchema = z.object({
  projectId: z.string().min(1).nullable(),
  column: boardColumnSchema,
  review: reviewConfigSchema.pick({ mode: true, model: true }),
});
export type TaskDefaults = z.infer<typeof taskDefaultsSchema>;

export const workspacePreferencesSchema = z.object({
  taskDefaults: taskDefaultsSchema.optional(),
  locale: localePreferenceSchema.default("system"),
  theme: z.enum(["system", "light", "dark"]),
  sendWithEnter: z.boolean(),
  notifications: z.boolean(),
  notificationEvents: z.enum(["complete", "failed", "all"]).default("complete"),
  chatFontSize: z.enum(["small", "default", "large"]).default("default"),
  density: z.enum(["compact", "default", "comfortable"]).default("default"),
  browserAutomationEnabled: z.boolean().default(true),
  codeModeEnabled: z.boolean().default(true),
});

export type WorkspacePreferences = z.infer<typeof workspacePreferencesSchema>;

export const workspacePreferencesUpdateSchema = workspacePreferencesSchema.partial().extend({
  locale: localePreferenceSchema.optional(),
  notificationEvents: workspacePreferencesSchema.shape.notificationEvents.removeDefault().optional(),
  chatFontSize: workspacePreferencesSchema.shape.chatFontSize.removeDefault().optional(),
  density: workspacePreferencesSchema.shape.density.removeDefault().optional(),
  browserAutomationEnabled: workspacePreferencesSchema.shape.browserAutomationEnabled.removeDefault().optional(),
  codeModeEnabled: workspacePreferencesSchema.shape.codeModeEnabled.removeDefault().optional(),
});

export const defaultWorkspacePreferences: WorkspacePreferences = {
  locale: "system",
  theme: "light",
  sendWithEnter: true,
  notifications: false,
  notificationEvents: "complete",
  chatFontSize: "default",
  density: "default",
  browserAutomationEnabled: true,
  codeModeEnabled: true,
};

const composerModelSchema = z.object({
  model: modelSelectionSchema.nullable(),
  effort: thinkingLevelSchema.nullable(),
});

export const workspaceViewSchema = z.object({
  activeThreadId: z.uuid().nullable(),
  modelChoices: z.record(z.uuid(), composerModelSchema),
  readingPositions: z.record(z.uuid(), z.union([z.number().nonnegative(), z.object({ entryId: z.string(), offset: z.number() })]).nullable()),
});

export type ComposerModelChoice = z.infer<typeof composerModelSchema>;
export type WorkspaceView = z.infer<typeof workspaceViewSchema>;

export const defaultWorkspaceView: WorkspaceView = {
  activeThreadId: null,
  modelChoices: {},
  readingPositions: {},
};
