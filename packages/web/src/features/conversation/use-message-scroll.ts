import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useVirtualizer, type VirtualItem } from "@tanstack/react-virtual";
import { useRemoteHosts } from "../remote/remote-hosts";
import { useWorkspaceStore } from "../workspace/store";

const TURN_HEIGHT = 280;
const inset = 24;
// Keep a bounded set of measurements only, never references to the transcript.
const measurements = new Map<string, VirtualItem[]>();
type Turn = { id: string; entryId?: string };

export function useMessageScroll(threadId: string, turns: Turn[], side: boolean) {
  const viewport = useRef<HTMLDivElement>(null);
  const [saved] = useState(() => useWorkspaceStore.getState().readingPositions[threadId] ?? null);
  const [atBottom, setAtBottom] = useState(saved === null);
  const [active, setActive] = useState(0);
  const position = useRef(saved);
  const cacheKey = JSON.stringify([useRemoteHosts.getState().activeKey, threadId, side]);
  const [snapshot] = useState(() => measurements.get(cacheKey) ?? []);
  const [anchor] = useState(() =>
    saved && typeof saved === "object" ? turns.findIndex((item) => item.entryId === saved.entryId) : -1,
  );
  const follow = saved === null || (typeof saved === "object" && anchor < 0);
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLDivElement>({
    count: turns.length,
    getScrollElement: () => viewport.current,
    getItemKey: useCallback((index: number) => turns[index].entryId ?? turns[index].id, [turns]),
    initialMeasurementsCache: snapshot,
    estimateSize: (index) =>
      index === anchor && saved && typeof saved === "object"
        ? Math.max(TURN_HEIGHT, saved.offset + 64)
        : TURN_HEIGHT,
    initialRect: { height: 640, width: 720 },
    initialOffset: (list) => {
      const height = list.getTotalSize();
      if (typeof saved === "number") return saved;
      if (!saved || anchor < 0) return Math.max(0, height - 640);
      return Math.max(0, list.measurementsCache[anchor].start + saved.offset);
    },
    gap: inset,
    paddingStart: inset,
    paddingEnd: side ? 32 : 72,
    scrollPaddingStart: inset,
    overscan: 1,
    anchorTo: "end",
    followOnAppend: true,
    scrollEndThreshold: 3,
    useFlushSync: false,
    onChange(list) {
      const element = list.scrollElement;
      if (!element || !element.clientHeight) return;
      const top = list.scrollOffset ?? 0;
      const item = list.getVirtualItemForOffset(top + inset + 1);
      const bottom = list.isAtEnd();
      setAtBottom(bottom);
      setActive(item?.index ?? 0);
      const entryId = item && turns[item.index]?.entryId;
      position.current = bottom ? null : entryId && item ? { entryId, offset: top - item.start } : top;
    },
  });

  useLayoutEffect(() => {
    const element = viewport.current!;
    const revision = useRemoteHosts.getState().revision;
    // Only compensate rows above the reading edge. The current turn may
    // grow below the viewport when its placeholder is replaced or it streams.
    virtualizer.shouldAdjustScrollPositionOnItemSizeChange = (item, _, list) =>
      item.end <= (list.scrollOffset ?? 0) + inset;
    if (follow) virtualizer.scrollToEnd();
    function save() {
      if (useRemoteHosts.getState().revision === revision) {
        useWorkspaceStore.getState().setReadingPosition(threadId, position.current);
      }
    }
    element.addEventListener("scrollend", save);
    window.addEventListener("pagehide", save);
    return () => {
      measurements.delete(cacheKey);
      measurements.set(cacheKey, virtualizer.takeSnapshot().slice(-200));
      if (measurements.size > 20) measurements.delete(measurements.keys().next().value!);
      element.removeEventListener("scrollend", save);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [cacheKey, follow, threadId, virtualizer]);

  function jumpTo(id: string) {
    const index = turns.findIndex((item) => item.id === id);
    if (index >= 0) virtualizer.scrollToIndex(index, { align: "start" });
  }

  return {
    viewport,
    virtualizer,
    atBottom,
    jumpTo,
    activeId: turns.at(atBottom ? -1 : active)?.id ?? null,
    scrollToBottom: () => virtualizer.scrollToEnd(),
  };
}
