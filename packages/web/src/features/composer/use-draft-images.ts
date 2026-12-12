import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useRef, useState } from "react";
import {
  chatImageBytes,
  chatImageMimeTypeSchema,
  maxChatImageBytes,
  maxChatImageCount,
} from "@pi-desktop/protocol";
import { useWorkspaceStore, type DraftImage } from "../workspace/store";
import { useRemoteHosts } from "../remote/remote-hosts";
import { fitClipboardImages } from "./clipboard-images";

const noImages: DraftImage[] = [];
export const imageInputAccept = chatImageMimeTypeSchema.options.join(",");

async function readImage(file: File): Promise<DraftImage> {
  const mimeType = chatImageMimeTypeSchema.parse(file.type);
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const preview = new Image();
  preview.src = `data:${mimeType};base64,${data}`;
  await preview.decode();
  return { id: crypto.randomUUID(), name: file.name, mimeType, data };
}

export function useDraftImages(draftKey: string) {
  const { t } = useLingui();
  const images = useWorkspaceStore((state) => state.draftImages[draftKey] ?? noImages);
  const update = useWorkspaceStore((state) => state.updateDraftImages);
  const reading = useRef(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  async function add(files: readonly File[], { fromClipboard = false } = {}) {
    if (!files.length || reading.current) return;
    setError(undefined);
    if (files.some((file) => !file.size || !chatImageMimeTypeSchema.safeParse(file.type).success)) {
      setError(t`Choose a valid PNG, JPEG, WebP, or GIF image`);
      return;
    }
    const budget = maxChatImageBytes - images.reduce((total, { data }) => total + chatImageBytes(data), 0);
    const inputBytes = files.reduce((total, file) => total + file.size, 0);
    const sizeError = t`Add up to 4 images with a combined size of 512 KB or less`;
    if (
      files.length + images.length > maxChatImageCount ||
      budget <= 0 ||
      (!fromClipboard && inputBytes > budget)
    ) {
      setError(sizeError);
      return;
    }

    reading.current = true;
    setLoading(true);
    const revision = useRemoteHosts.getState().revision;
    try {
      const prepared = inputBytes > budget ? await fitClipboardImages(files, budget) : files;
      if (useRemoteHosts.getState().revision !== revision) return;
      if (prepared.reduce((total, file) => total + file.size, 0) > budget) {
        setError(sizeError);
        return;
      }
      const added = await Promise.all(prepared.map(readImage));
      if (useRemoteHosts.getState().revision !== revision) return;
      update(draftKey, (current) => {
        const next = [...current, ...added];
        if (
          next.length > maxChatImageCount ||
          next.reduce((total, { data }) => total + chatImageBytes(data), 0) > maxChatImageBytes
        ) {
          throw new Error(t`The images exceed the size or count limit`);
        }
        return next;
      });
    } catch (cause) {
      if (useRemoteHosts.getState().revision === revision) {
        setError(cause instanceof Error && cause.name === "Error" ? errorMessage(cause) : t`Could not read the selected images`);
      }
    } finally {
      reading.current = false;
      setLoading(false);
    }
  }

  function remove(ids: readonly string[]) {
    update(draftKey, (current) => current.filter((image) => !ids.includes(image.id)));
    setError(undefined);
  }

  return { images, add, remove, loading, error };
}
