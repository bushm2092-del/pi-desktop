import { useLingui } from "@lingui/react/macro";
import { TurnNavigator, type TurnNavigatorItem } from "@pi-desktop/ui/components/turn-navigator";
import { toast } from "@pi-desktop/ui/components/toast";
import { useState } from "react";
import { useRemoteHosts } from "../../remote/remote-hosts";
import styles from "./conversation-turn-navigator.module.css";

function loadBookmarks(key: string) {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(value)) return new Set<string>(value.filter((id) => typeof id === "string"));
  } catch { /* Storage can be unavailable. */ }
  return new Set<string>();
}

function BookmarkedNavigator({ storageKey, items, activeId, onNavigate }: {
  storageKey: string;
  items: readonly TurnNavigatorItem[];
  activeId: string | null;
  onNavigate: (id: string) => void;
}) {
  const { t } = useLingui();
  const [bookmarks, setBookmarks] = useState(() => loadBookmarks(storageKey));
  function toggle(id: string) {
    const next = new Set(bookmarks);
    if (!next.delete(id)) next.add(id);
    try {
      if (next.size) localStorage.setItem(storageKey, JSON.stringify([...next]));
      else localStorage.removeItem(storageKey);
    } catch {
      toast.error(t`Turn bookmark could not be saved on this device.`);
      return;
    }
    setBookmarks(next);
  }
  return <TurnNavigator items={items} activeId={activeId} bookmarks={bookmarks} onNavigate={onNavigate} onToggleBookmark={toggle} />;
}

export function ConversationTurnNavigator({ threadId, items, activeId, jumpTo }: {
  threadId: string;
  items: readonly TurnNavigatorItem[];
  activeId: string | null;
  jumpTo: (id: string) => void;
}) {
  const workspace = useRemoteHosts((state) => state.activeKey);
  if (items.length < 2) return null;
  const storageKey = `pi-turn-bookmarks:${JSON.stringify([workspace, threadId])}`;
  return <div className={styles.railLayer}>
    <div className={styles.railGutter}>
      <div className={styles.railPosition}>
        <BookmarkedNavigator key={storageKey} storageKey={storageKey} items={items} activeId={activeId} onNavigate={jumpTo} />
      </div>
    </div>
  </div>;
}