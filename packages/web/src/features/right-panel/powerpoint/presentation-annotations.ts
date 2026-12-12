import type { SlideAnnotation } from "@pi-desktop/ui/components/powerpoint-preview";

export function readAnnotations(key: string): SlideAnnotation[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is SlideAnnotation => item && typeof item === "object"
      && typeof item.id === "string" && typeof item.slideId === "string" && typeof item.note === "string"
      && [item.x, item.y, item.width, item.height].every((n) => typeof n === "number" && n >= 0 && n <= 1));
  } catch { return []; }
}

export function hasPreviousAnnotations(prefix: string, current: string) {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key !== current && key.startsWith(prefix) && readAnnotations(key).length) return true;
    }
  } catch { /* Storage may be disabled in this browser. */ }
  return false;
}

export function saveAnnotations(key: string, items: SlideAnnotation[]) {
  if (items.length) localStorage.setItem(key, JSON.stringify(items));
  else localStorage.removeItem(key);
}
