import { useLingui } from "@lingui/react/macro";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createIcon } from "../icons/create-icon";
import { IconButton } from "../icon-button/icon-button";
import { Popover, PopoverAnchor, PopoverContent } from "../popover/popover";
import styles from "./turn-navigator.module.css";
import { TurnResponsePreview } from "./turn-response-preview";

export interface TurnNavigatorItem {
  id: string;
  prompt: string;
  response?: string;
  targetId?: string;
}

const pitch = 10;
const groupSize = 64;
const bookmarkOutline = "M13.525 12.075c0 1.55-1.6875 2.525-3.0375 1.75l-2-1.15c-0.3-0.175-0.675-0.175-0.975 0l-2 1.15c-1.35 0.775-3.0375-0.2-3.0375-1.75v-7.275c0-1.8375 1.4875-3.325 3.325-3.325h4.4c1.8375 0 3.325 1.4875 3.325 3.325v7.275z";
const bookmarkCutout = "M6.9875 11.7625c0.625-0.3625 1.4-0.3625 2.025 0l2 1.15c0.65 0.375 1.4625-0.0875 1.4625-0.8375v-7.275c0-1.2625-1.0125-2.275-2.275-2.275h-4.4c-1.2625 0-2.275 1.0125-2.275 2.275v7.275c0 0.75 0.8125 1.2125 1.4625 0.8375l2-1.15z";
const BookmarkIcon = createIcon("16", "0 0 16 16", [
  { evenodd: true, d: bookmarkOutline + bookmarkCutout },
]);
const FilledBookmarkIcon = createIcon("16", "0 0 16 16", [
  { evenodd: false, d: bookmarkOutline },
]);

/** Conversation-side markers, an anchored turn preview, and optional bookmarks. */
export function TurnNavigator({ items, activeId, bookmarks, onToggleBookmark, onNavigate }: {
  items: readonly TurnNavigatorItem[];
  activeId: string | null;
  bookmarks?: ReadonlySet<string>;
  onToggleBookmark?: (id: string) => void;
  onNavigate: (id: string) => void;
}) {
  const { t } = useLingui();
  const rail = useRef<HTMLDivElement>(null);
  const bookmarkButton = useRef<HTMLButtonElement>(null);
  const focusBookmark = useRef(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const interacting = useRef(false);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const active = items.findIndex(({ id }) => id === activeId);
  const previewIndex = previewId === null ? -1 : items.findIndex(({ id }) => id === previewId);
  const preview = items[previewIndex];
  const saved = preview !== undefined && bookmarks?.has(preview.id);
  const tabId = items.some(({ id }) => id === focusedId) ? focusedId : items[Math.max(0, active)]?.id;
  const groups = Array.from({ length: Math.ceil(items.length / groupSize) }, (_, group) =>
    items.slice(group * groupSize, (group + 1) * groupSize));

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);
  useLayoutEffect(() => {
    const element = rail.current;
    if (!element || active < 0 || interacting.current || element.contains(document.activeElement)) return;
    const top = active * pitch;
    if (top < element.scrollTop + 12 || top + pitch > element.scrollTop + element.clientHeight - 12) {
      element.scrollTop = top - element.clientHeight / 2 + pitch / 2;
    }
  }, [active, items.length]);

  useLayoutEffect(() => {
    if (!focusBookmark.current || !bookmarkButton.current) return;
    focusBookmark.current = false;
    bookmarkButton.current.focus();
  }, [previewId]);

  function keepPreview() {
    window.clearTimeout(closeTimer.current);
  }

  function dismissSoon() {
    keepPreview();
    closeTimer.current = window.setTimeout(() => setPreviewId(null), 240);
  }

  function showPreview(id: string) {
    keepPreview();
    setPreviewId(id);
  }

  function buttonAt(index: number) {
    return rail.current?.querySelector<HTMLButtonElement>(`[data-turn-index="${index}"]`);
  }

  function navigateKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowUp": next = Math.max(0, index - 1); break;
      case "ArrowDown": next = Math.min(items.length - 1, index + 1); break;
      case "Home": next = 0; break;
      case "End": next = items.length - 1; break;
      case "ArrowRight":
        if (!onToggleBookmark) return;
        event.preventDefault();
        if (previewIndex === index && bookmarkButton.current) bookmarkButton.current.focus();
        else {
          focusBookmark.current = true;
          showPreview(items[index].id);
        }
        return;
      default: return;
    }
    event.preventDefault();
    const button = buttonAt(next);
    button?.focus({ preventScroll: true });
    if (rail.current) {
      const top = next * pitch;
      if (top < rail.current.scrollTop + 12 || top + pitch > rail.current.scrollTop + rail.current.clientHeight - 12) {
        rail.current.scrollTop = top - rail.current.clientHeight / 2 + pitch / 2;
      }
    }
  }

  if (items.length < 2) return null;
  const previewTurn = previewIndex + 1;
  return (
    <Popover open={preview !== undefined} onOpenChange={(open) => { if (!open) setPreviewId(null); }}>
      <nav className={styles.frame} style={{ "--turn-navigator-track-size": `${items.length * pitch}px` } as CSSProperties}
        aria-label={t`Conversation turns`}
        onPointerEnter={() => { interacting.current = true; }}
        onPointerLeave={() => { interacting.current = false; dismissSoon(); }}>
        <div ref={rail} data-floating-navigation-rail-list="true" data-thread-user-message-navigation-rail-list="true"
          className={`${styles.rail} vertical-scroll-fade-mask`}
          onScroll={(event) => {
            const { scrollTop, clientHeight } = event.currentTarget;
            if (preview && (previewIndex * pitch < scrollTop || (previewIndex + 1) * pitch > scrollTop + clientHeight)) {
              setPreviewId(null);
            }
          }}>
          <div className={styles.track}>
            {groups.map((group, block) => (
              <div className={styles.group} key={block} style={{ height: group.length * pitch }}>
                {group.map((item, offset) => {
                  const index = block * groupSize + offset;
                  const turn = index + 1;
                  const label = item.prompt || t`Turn ${turn}`;
                  const distance = previewIndex < 0 ? undefined : Math.abs(index - previewIndex);
                  return (
                    <button key={item.id} type="button" className={styles.mark} data-turn-index={index}
                      data-thread-user-message-navigation-item-id={item.id} tabIndex={item.id === tabId ? 0 : -1}
                      aria-current={index === active ? "true" : undefined} aria-controls={item.targetId}
                      aria-keyshortcuts={onToggleBookmark ? "ArrowRight" : undefined}
                      aria-label={t`Jump to turn ${turn}: ${label}`}
                      onPointerEnter={() => showPreview(item.id)}
                      onFocus={() => { setFocusedId(item.id); showPreview(item.id); }}
                      onBlur={dismissSoon}
                      onKeyDown={(event) => navigateKeys(event, index)}
                      onClick={() => { setPreviewId(null); onNavigate(item.id); }}>
                      <span className={styles.marker} aria-hidden="true" data-neighbor-distance={distance}
                        data-bookmarked={bookmarks?.has(item.id) || undefined}
                        data-latest={index === items.length - 1 || undefined} />
                    </button>
                  );
                })}
              </div>
            ))}
            {preview && <PopoverAnchor aria-hidden="true" className={styles.anchor} style={{ top: previewIndex * pitch }} />}
          </div>
        </div>
      </nav>
      {preview && <PopoverContent variant="bare" side="right" align="center" sideOffset={0} collisionPadding={6}
        hideWhenDetached className={styles.previewPopover}
        onPointerEnter={keepPreview} onPointerLeave={dismissSoon} onFocusCapture={keepPreview}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) dismissSoon(); }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (focusBookmark.current && bookmarkButton.current) {
            focusBookmark.current = false;
            bookmarkButton.current.focus();
          }
        }} onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => { if (rail.current?.contains(event.target as Node)) event.preventDefault(); }}
        onEscapeKeyDown={(event) => {
          event.preventDefault();
          if (bookmarkButton.current === document.activeElement) buttonAt(previewIndex)?.focus({ preventScroll: true });
          setPreviewId(null);
        }} aria-label={preview.prompt || t`Turn ${previewTurn}`}>
        <div className={styles.previewCard} data-thread-user-message-navigation-tooltip-preview="true">
          <div className="flex min-w-0 items-center gap-1.5 font-medium">
            <span className="min-w-0 flex-1 truncate">{preview.prompt || t`Turn ${previewTurn}`}</span>
            {onToggleBookmark && <IconButton ref={bookmarkButton} size="2xs" iconSize="sm" variant="transparent"
              aria-label={saved ? t`Remove turn bookmark` : t`Bookmark turn`} aria-pressed={Boolean(saved)}
              className={styles.bookmark} onClick={() => onToggleBookmark(preview.id)}>
              {saved ? <FilledBookmarkIcon /> : <BookmarkIcon />}
            </IconButton>}
          </div>
          {preview.response && <TurnResponsePreview response={preview.response} />}
        </div>
      </PopoverContent>}
    </Popover>
  );
}
