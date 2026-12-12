import styles from "./resize-handle.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

export interface PanelSizing {
  value: number;
  min: number;
  max: number;
  resize: (value: number) => void;
  reset: () => void;
}

interface ResizeHandleProps {
  edge: "start" | "end";
  label: string;
  controls: string;
  sizing: PanelSizing;
}

const keyboardStep = 16;

export function ResizeHandle({ edge, label, controls, sizing }: ResizeHandleProps) {
  const drag = useRef<{ pointerId: number; startX: number; startValue: number; scale: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const { value, min, max, resize, reset } = sizing;

  function direction(element: HTMLDivElement) {
    const growingEdge = getComputedStyle(element).direction === "rtl" ? "start" : "end";
    return edge === growingEdge ? 1 : -1;
  }

  function change(next: number) {
    const clamped = Math.max(min, Math.min(max, next));
    if (clamped !== value) resize(clamped);
  }

  function updateOrigin(event: PointerEvent<HTMLDivElement>, bounds = event.currentTarget.getBoundingClientRect()) {
    const origin = (event.clientY - bounds.top) / bounds.height;
    event.currentTarget.style.setProperty("--guide-origin", `${origin * 100}%`);
  }

  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !event.isPrimary || min === max) return;
    const element = event.currentTarget;
    const bounds = element.getBoundingClientRect();
    const zoom = bounds.width / element.offsetWidth;
    updateOrigin(event, bounds);
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startValue: value,
      scale: direction(element) / zoom,
    };
    element.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state) updateOrigin(event);
    if (state?.pointerId === event.pointerId) {
      change(state.startValue + (event.clientX - state.startX) * state.scale);
    }
  }

  function stop(event: PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointerId !== event.pointerId) return;
    if (event.type === "pointerup") updateOrigin(event);
    drag.current = null;
    setDragging(false);
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const step = keyboardStep * direction(event.currentTarget);
    switch (event.key) {
      case "ArrowLeft":
        change(value - step);
        break;
      case "ArrowRight":
        change(value + step);
        break;
      case "Home":
        change(min);
        break;
      case "End":
        change(max);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-controls={controls}
      aria-valuemin={Math.round(min)}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(value)}
      tabIndex={0}
      data-resize-dragging={dragging || undefined}
      className={cn(
        "no-drag absolute inset-y-0 z-50 w-2 cursor-col-resize touch-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
        styles.gradient,
        edge === "start" ? "-start-1" : "-end-1",
      )}
      onPointerEnter={move}
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onDoubleClick={reset}
      onKeyDown={handleKey}
    />
  );
}
