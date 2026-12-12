import { useLingui } from "@lingui/react/macro";
import { useState, type ComponentProps } from "react";
import type { ExtraProps } from "streamdown";
import { ImageIcon } from "../icons/icons";

/** 未经用户确认不加载外部图片：先显示占位，点击后再请求。 */
export function UnverifiedImage({ node: _node, src, alt }: ComponentProps<"img"> & ExtraProps) {
  const { t } = useLingui();
  const [loaded, setLoaded] = useState(false);

  if (loaded && typeof src === "string") {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className="my-3 block h-auto max-h-[var(--markdown-wide-block-max-height)] w-fit max-w-full rounded-md object-contain"
      />
    );
  }

  return (
    <span className="my-3 inline-flex min-h-24 min-w-24 max-w-full items-center justify-center rounded-md border-0 bg-(--color-background-secondary-ghost-hover) p-0 text-secondary">
      <span
        className="flex flex-col items-center gap-2 p-3 text-center text-sm select-none"
        data-markdown-copy="exclude"
      >
        <span className="sr-only">{alt}</span>
        <ImageIcon />
        <span>{t`Unverified image`}</span>
        <button
          type="button"
          className="no-drag h-6 cursor-interaction rounded-lg border-0 bg-[color-mix(in_srgb,var(--color-text)_5%,transparent)] px-2 text-xs leading-4 text-default select-none hover:bg-[color-mix(in_srgb,var(--color-text)_10%,transparent)]"
          onClick={() => setLoaded(true)}
        >
          {t`Load image`}
        </button>
      </span>
    </span>
  );
}
