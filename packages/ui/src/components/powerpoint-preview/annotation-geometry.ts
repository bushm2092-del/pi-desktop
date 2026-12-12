export interface Point { x: number; y: number }
export interface Region extends Point { width: number; height: number }
export interface SlideObject extends Region { rotation?: number }

export const clampUnit = (value: number) => Math.min(1, Math.max(0, value));

export function regionBetween(a: Point, b: Point): Region {
  return {
    x: Math.min(a.x, b.x), y: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y),
  };
}

/** Hit-test slide objects in paint order, without coupling to renderer markup. */
export function objectRegionAt(objects: readonly SlideObject[], canvas: Pick<Region, "width" | "height">, point: Point) {
  const px = point.x * canvas.width;
  const py = point.y * canvas.height;
  for (let i = objects.length - 1; i >= 0; i--) {
    const { x, y, width, height, rotation = 0 } = objects[i];
    if (width <= 0 || height <= 0) continue;
    const cx = x + width / 2;
    const cy = y + height / 2;
    const angle = rotation * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dx = px - cx;
    const dy = py - cy;
    if (Math.abs(dx * cos + dy * sin) > width / 2 || Math.abs(-dx * sin + dy * cos) > height / 2) continue;
    const rx = (width * Math.abs(cos) + height * Math.abs(sin)) / 2;
    const ry = (width * Math.abs(sin) + height * Math.abs(cos)) / 2;
    return regionBetween(
      { x: clampUnit((cx - rx) / canvas.width), y: clampUnit((cy - ry) / canvas.height) },
      { x: clampUnit((cx + rx) / canvas.width), y: clampUnit((cy + ry) / canvas.height) },
    );
  }
}
