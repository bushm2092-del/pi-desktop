import { z } from "zod";

export const maxChatImageCount = 4;
export const maxChatImageBytes = 512 * 1024;

export const chatImageMimeTypeSchema = z.enum(["image/png", "image/jpeg", "image/webp", "image/gif"]);
export const chatImageSchema = z.object({
  mimeType: chatImageMimeTypeSchema,
  data: z.base64().min(4),
});

export type ChatImage = z.infer<typeof chatImageSchema>;

export function chatImageBytes(data: string) {
  const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
  return (data.length / 4) * 3 - padding;
}

export const chatInputImagesSchema = z
  .array(chatImageSchema)
  .max(maxChatImageCount)
  .refine(
    (images) => images.reduce((bytes, { data }) => bytes + chatImageBytes(data), 0) <= maxChatImageBytes,
    "图片总大小超出限制",
  );
