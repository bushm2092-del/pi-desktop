import { create } from "zustand";
import { useLayoutEffect, useRef } from "react";

const initial = { query: "", project: "all", scroll: {} as Record<string, number> };
export const useBoardView = create(() => initial);
export function resetBoardView() {
  useBoardView.setState(initial);
}
export function useBoardScroll(id: string, horizontal = false) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const key = horizontal ? "scrollLeft" : "scrollTop";
    node[key] = useBoardView.getState().scroll[id] ?? 0;
    const save = () => useBoardView.setState((state) => ({ scroll: { ...state.scroll, [id]: node[key] } }));
    node.addEventListener("scroll", save);
    return () => node.removeEventListener("scroll", save);
  }, [id, horizontal]);
  return ref;
}
