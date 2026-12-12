import { desktopBrowser } from "@pi-desktop/browser";
import { useEffect, useRef, useState } from "react";
import { BrowserIcon } from "../../icons";
import type { BrowserTab } from "../../store";

export function BrowserSpaceThumbnail({ tab }: { tab: BrowserTab }) {
  const container = useRef<HTMLSpanElement>(null);
  const [image, setImage] = useState<string | null>(null);
  const { threadId, id, title } = tab;
  const address = tab.history[tab.index];

  useEffect(() => {
    const desktop = desktopBrowser();
    if (!desktop || !container.current) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout>;
    setImage(null);

    const capture = async () => {
      if (threadId) return desktop.automation.preview(threadId, id);
      const guest = document.querySelector<Electron.WebviewTag>(`[data-tab-id="${CSS.escape(id)}"] webview`);
      const frame = await guest?.capturePage();
      return frame && !frame.isEmpty() ? frame.resize({ width: 640 }).toDataURL() : null;
    };

    function refresh(attempt: number) {
      void capture()
        .catch(() => null)
        .then((url) => {
          if (!active) return;
          if (url) setImage(url);
          else if (attempt < 3) retry = setTimeout(() => refresh(attempt + 1), 200 * (attempt + 1));
        });
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        refresh(0);
      },
      { rootMargin: "160px" },
    );
    observer.observe(container.current);
    return () => {
      active = false;
      clearTimeout(retry);
      observer.disconnect();
    };
  }, [threadId, id, title, address]);

  return (
    <span
      ref={container}
      className="relative grid aspect-[16/9] min-w-0 overflow-hidden rounded-md border-hairline border-default bg-surface-secondary"
    >
      {image ? (
        <img src={image} alt="" className="absolute inset-0 size-full object-cover object-top" />
      ) : (
        <BrowserIcon className="place-self-center text-tertiary" />
      )}
    </span>
  );
}
