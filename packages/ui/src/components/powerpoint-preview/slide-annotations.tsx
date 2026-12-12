import { useRef, useState, type PointerEvent } from "react";
import { Popover, PopoverAnchor } from "../popover/popover";
import { AnnotationNote } from "./annotation-note";
import { clampUnit, objectRegionAt, regionBetween, type Point, type Region, type SlideObject } from "./annotation-geometry";
import css from "./powerpoint-preview.module.css";

export interface SlideAnnotation extends Region { id: string; slideId: string; note: string }

const dragThreshold = 4;
function position(event: PointerEvent<HTMLDivElement>) {
  const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
  return { x: clampUnit((event.clientX - left) / width), y: clampUnit((event.clientY - top) / height) };
}
const regionStyle = ({ x, y, width, height }: Region) => ({
  left: `${x * 100}%`, top: `${y * 100}%`, width: `${width * 100}%`, height: `${height * 100}%`,
});

export function SlideAnnotations({ slideId, items, objects, canvas, drawing, onChange, onFinish }: {
  slideId: string; items: readonly SlideAnnotation[];
  objects: readonly SlideObject[]; canvas: Pick<Region, "width" | "height">; drawing: boolean;
  onChange: (items: SlideAnnotation[]) => void; onFinish: () => void;
}) {
  const origin = useRef<{ id: number; point: Point; clientX: number; clientY: number } | null>(null);
  const [draft, setDraft] = useState<Region>();
  const [hovered, setHovered] = useState<Region>();
  const [selected, setSelected] = useState<SlideAnnotation>();
  function close() { setSelected(undefined); }
  function clearPointer() {
    origin.current = null;
    setDraft(undefined);
    setHovered(undefined);
  }
  function moved(event: PointerEvent<HTMLDivElement>, start: NonNullable<typeof origin.current>) {
    return Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) >= dragThreshold;
  }
  const preview = drawing && (draft ?? hovered);
  return <Popover open={!!selected} onOpenChange={(open) => { if (!open) close(); }}>
    <div className={css.annotations} data-drawing={drawing}
      onPointerDown={(event) => {
        if (!drawing || event.button !== 0 || origin.current) return;
        close();
        origin.current = { id: event.pointerId, point: position(event), clientX: event.clientX, clientY: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!drawing) return;
        const point = position(event);
        const start = origin.current;
        if (!start) setHovered(objectRegionAt(objects, canvas, point));
        else if (start.id === event.pointerId && moved(event, start)) setDraft(regionBetween(start.point, point));
      }}
      onPointerLeave={() => setHovered(undefined)}
      onLostPointerCapture={clearPointer}
      onPointerUp={(event) => {
        const start = origin.current;
        if (!start || start.id !== event.pointerId) return;
        const point = position(event);
        const region = moved(event, start) ? regionBetween(start.point, point) : objectRegionAt(objects, canvas, point);
        clearPointer();
        if (!drawing || !region || region.width === 0 || region.height === 0) return;
        setSelected({ ...region, id: crypto.randomUUID(), slideId, note: "" });
        onFinish();
      }}>
      {items.filter((item) => item.slideId === slideId && item.id !== selected?.id).map((item) => <button key={item.id} type="button"
        className={css.region} style={regionStyle(item)} title={item.note} aria-label={item.note} disabled={drawing}
        onClick={() => setSelected(item)} />)}
      {preview && <span className={css.region} data-preview style={regionStyle(preview)} aria-hidden="true" />}
      {selected && <PopoverAnchor asChild>
        <span className={css.region} data-preview style={regionStyle(selected)} aria-hidden="true" />
      </PopoverAnchor>}
    </div>
    {selected && <AnnotationNote key={selected.id} initialNote={selected.note} onCancel={close}
      onSave={(note) => {
        onChange([...items.filter((item) => item.id !== selected.id), { ...selected, note }]);
        close();
      }} onDelete={selected.note ? () => {
        onChange(items.filter((item) => item.id !== selected.id));
        close();
      } : undefined} />}
  </Popover>;
}
