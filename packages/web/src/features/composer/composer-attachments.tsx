import { useLingui } from "@lingui/react/macro";
import { X } from "lucide-react";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { ChatImagePreview } from "@/components/chat-image";
import type { DraftImage } from "../workspace/store";
import styles from "./composer-layout.module.css";

export function ComposerAttachments({
  images,
  onRemove,
}: {
  images: readonly DraftImage[];
  onRemove: (id: string) => void;
}) {
  const { t } = useLingui();
  return (
    <div
      className={styles.composerLayoutAttachments}
      data-composer-attachments=""
      data-composer-spacing="default"
      data-visible-attachments={images.length ? "" : undefined}
    >
      {images.length ? (
        <ul className="flex gap-2 overflow-x-auto px-3 pt-3 pb-1" aria-label={t`Image attachments`}>
          {images.map((image) => (
            <li key={image.id} className="group relative shrink-0">
              <ChatImagePreview
                image={image}
                alt={image.name}
                className="size-[7.625rem] rounded-lg border border-[color:var(--color-border)] bg-surface object-cover"
              />
              <IconButton
                size="2xs"
                radius="full"
                className="absolute end-1 top-1 bg-surface shadow pointer-fine:opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                aria-label={t`Remove image: ${image.name}`}
                onClick={() => onRemove(image.id)}
              >
                <X size={12} aria-hidden="true" />
              </IconButton>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
