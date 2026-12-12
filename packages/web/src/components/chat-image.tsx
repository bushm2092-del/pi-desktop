import type { ComponentProps } from "react";
import type { ChatImage } from "@pi-desktop/protocol";

export function ChatImagePreview({
  image,
  ...props
}: Omit<ComponentProps<"img">, "src"> & { image: ChatImage }) {
  return <img src={`data:${image.mimeType};base64,${image.data}`} {...props} />;
}
