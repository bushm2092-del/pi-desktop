import { useSyncExternalStore, type DragEvent } from "react";

export type DropPosition = "before" | "after";
type DragAxis = "x" | "y";

interface DragState {
  type: string;
  sourceId: string;
  overId?: string;
  position?: DropPosition;
}

let state: DragState | null = null;
const listeners = new Set<() => void>();

function setState(next: DragState | null) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** 把 `sourceId` 移到 `destinationId` 的前面或后面，返回新的 id 顺序。 */
export function reorderIds(
  ids: readonly string[],
  sourceId: string,
  destinationId: string,
  position: DropPosition,
) {
  if (sourceId === destinationId) return [...ids];
  const rest = ids.filter((id) => id !== sourceId);
  const index = rest.indexOf(destinationId);
  rest.splice(position === "before" ? index : index + 1, 0, sourceId);
  return rest;
}

interface DragReorderOptions {
  /** 同一类型的列表之间才能互相放置，例如 `thread`、`project`。 */
  type: string;
  id: string;
  axis?: DragAxis;
  disabled?: boolean;
  onReorder: (sourceId: string, destinationId: string, position: DropPosition) => void;
}

/**
 * 列表项拖拽排序：返回要铺到元素上的属性。
 * 拖动中的元素带 `data-dragging`，悬停的目标带 `data-drop-position`，
 * 样式由主题里的 `.drag-reorder` 提供。
 */
export function useDragReorder({ type, id, axis = "y", disabled, onReorder }: DragReorderOptions) {
  const current = useSyncExternalStore(subscribe, () => state);
  const sameType = current?.type === type;
  const dragging = sameType && current.sourceId === id;
  const position = sameType && current.overId === id && !dragging ? current.position : undefined;

  function positionOf(event: DragEvent<HTMLElement>): DropPosition {
    const rect = event.currentTarget.getBoundingClientRect();
    const [offset, size] =
      axis === "x" ? [event.clientX - rect.left, rect.width] : [event.clientY - rect.top, rect.height];
    return offset < size / 2 ? "before" : "after";
  }

  return {
    className: "drag-reorder",
    draggable: !disabled,
    "data-dragging": dragging ? "" : undefined,
    "data-drop-position": position,
    "data-drop-axis": axis,
    onDragStart: (event: DragEvent<HTMLElement>) => {
      event.stopPropagation();
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(`application/x-pi-${type}`, id);
      setState({ type, sourceId: id });
    },
    onDragEnd: () => setState(null),
    onDragOver: (event: DragEvent<HTMLElement>) => {
      if (state?.type !== type) return;
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "move";
      const next = positionOf(event);
      if (state.overId !== id || state.position !== next) setState({ ...state, overId: id, position: next });
    },
    onDragLeave: (event: DragEvent<HTMLElement>) => {
      if (state?.overId !== id || event.currentTarget.contains(event.relatedTarget as Node | null)) return;
      setState({ type: state.type, sourceId: state.sourceId });
    },
    onDrop: (event: DragEvent<HTMLElement>) => {
      if (state?.type !== type) return;
      event.preventDefault();
      event.stopPropagation();
      const { sourceId } = state;
      const next = positionOf(event);
      setState(null);
      if (sourceId !== id) onReorder(sourceId, id, next);
    },
  };
}
