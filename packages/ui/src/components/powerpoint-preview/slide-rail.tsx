import { useLingui } from "@lingui/react/macro";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconButton } from "../icon-button/icon-button";
import { DockThumbnailsIcon } from "../icons/presentation-icons";
import css from "./powerpoint-preview.module.css";

function VisibleThumbnail({ render }: { render: () => ReactNode }) {
  const host = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!host.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "100px" });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  return <span ref={host} className={css.thumbnailBody}>{visible && render()}</span>;
}

export function SlideRail({ slides, active, ratio, onSelect, render }: {
  slides: readonly string[]; active: number; ratio: number;
  onSelect: (index: number) => void; render: (index: number) => ReactNode;
}) {
  const { t } = useLingui();
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const stack = useRef<HTMLButtonElement>(null);
  const pin = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const open = hover || pinned;
  useEffect(() => {
    if (!open || !list.current) return;
    const selected = list.current.querySelector('[aria-current="page"]');
    if (!selected) return;
    const viewport = list.current.getBoundingClientRect();
    const item = selected.getBoundingClientRect();
    if (item.top < viewport.top) list.current.scrollTop += item.top - viewport.top;
    if (item.bottom > viewport.bottom) list.current.scrollTop += item.bottom - viewport.bottom;
  }, [active, open]);
  const count = slides.length;
  const label = t`Show slide thumbnails`;
  return <nav className={css.rail} data-open={open} data-pinned={pinned} aria-label={label}
    onPointerLeave={() => setHover(false)}
    onKeyDown={(event) => {
      if (event.key === "Escape" && open) {
        event.stopPropagation(); setHover(false); setPinned(false);
        requestAnimationFrame(() => stack.current?.focus());
      }
    }}>
    <button ref={stack} type="button" className={css.stack} tabIndex={pinned ? -1 : 0}
      aria-label={label} aria-expanded={open} onPointerEnter={(event) => { if (event.pointerType === "mouse") setHover(true); }}
      onClick={() => { setPinned(true); requestAnimationFrame(() => pin.current?.focus()); }}>
      {Array.from({ length: Math.min(count, 30) }, (_, i) => <span key={i} data-active={i === Math.floor(active * Math.min(count, 30) / Math.max(count, 1))} />)}
    </button>
    <div className={css.railPanel} inert={!open}>
      <header className={css.railHeader}>
        <span>{count === 1 ? t`${count} slide` : t`${count} slides`}</span>
        <IconButton ref={pin} variant="ghost" size="xs" aria-label={pinned ? t`Close slide thumbnails` : t`Keep slide thumbnails open`}
          aria-pressed={pinned} onClick={() => {
            if (!pinned) setPinned(true);
            else { setPinned(false); setHover(false); requestAnimationFrame(() => stack.current?.focus()); }
          }}><DockThumbnailsIcon /></IconButton>
      </header>
      <div ref={list} className={css.thumbnails}>
        {open && slides.map((id, index) => <button key={id} type="button" className={css.thumbnail}
          aria-current={index === active ? "page" : undefined} aria-label={t`Slide ${index + 1}`}
          onClick={() => onSelect(index)}>
          <span className={css.number}>{index + 1}</span>
          <span className={css.thumbnailSurface} style={{ aspectRatio: ratio }} aria-hidden="true">
            <VisibleThumbnail render={() => render(index)} />
          </span>
        </button>)}
      </div>
    </div>
  </nav>;
}
