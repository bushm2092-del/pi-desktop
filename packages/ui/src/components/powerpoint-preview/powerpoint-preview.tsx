import { useLingui } from "@lingui/react/macro";
import { PptxI18nProvider, SlideThumbnail, useViewerBuildingBlocks } from "pptx-react-viewer";
import "pptx-react-viewer/canvas.css";
import { useEffect, useRef, useState } from "react";
import { Alert } from "../alert/alert";
import { IconButton } from "../icon-button/icon-button";
import { CloseIcon } from "../icons/icons";
import { PresentationToolbar, type PresentationStart, type PresentationZoom } from "./presentation-toolbar";
import { SlideAnnotations, type SlideAnnotation } from "./slide-annotations";
import { SlideRail } from "./slide-rail";
import css from "./powerpoint-preview.module.css";

export type { SlideAnnotation } from "./slide-annotations";

export interface PowerPointPreviewProps {
  content: Uint8Array;
  title: string;
  path?: string;
  annotations: readonly SlideAnnotation[];
  onAnnotationsChange: (annotations: SlideAnnotation[]) => void;
  onDownload: () => void;
  onShare?: () => void;
  onReload?: () => void;
}

const useBuiltInTranslation = () => undefined;

export function PowerPointPreview(props: PowerPointPreviewProps) {
  const { i18n } = useLingui();
  return <PptxI18nProvider locale={i18n.locale} translate={useBuiltInTranslation}><Presentation {...props} /></PptxI18nProvider>;
}

function Presentation({ content, title, path, annotations, onAnnotationsChange, onDownload, onShare, onReload }: PowerPointPreviewProps) {
  const { t } = useLingui();
  const root = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState<PresentationZoom>("fit");
  const [drawing, setDrawing] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const nativeFullscreen = useRef(false);
  const { slidesPaneProps: deck, loading, error } = useViewerBuildingBlocks({
    content, canEdit: false, allowExternalContent: false, googleFonts: false, autosaveEnabled: false,
  });
  const { slides, activeSlideIndex, onSelectSlide, canvasSize } = deck;
  const active = slides[activeSlideIndex];
  const ratio = canvasSize.width / Math.max(canvasSize.height, 1) || 16 / 9;
  const margin = presenting ? 0 : 48;
  const fitWidth = Math.min(area.width - margin, (area.height - margin) * ratio);
  const width = Math.floor(presenting || zoom === "fit" ? fitWidth : canvasSize.width * zoom / 100);
  const pick = (index: number) => {
    const next = Math.max(0, Math.min(slides.length - 1, index));
    if (next !== activeSlideIndex) onSelectSlide(next);
  };

  useEffect(() => {
    const node = viewport.current!;
    const observer = new ResizeObserver(([entry]) => setArea({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const changed = () => {
      if (document.fullscreenElement === root.current) nativeFullscreen.current = true;
      else if (nativeFullscreen.current) {
        nativeFullscreen.current = false;
        setPresenting(false);
      }
    };
    document.addEventListener("fullscreenchange", changed);
    return () => document.removeEventListener("fullscreenchange", changed);
  }, []);
  useEffect(() => {
    if (presenting) root.current?.focus();
  }, [presenting]);

  function present(start: PresentationStart) {
    if (start === "first") pick(0);
    setDrawing(false);
    setPresenting(true);
    // Embedded or policy-restricted browsers can still present inside the panel.
    if (document.fullscreenEnabled) void root.current?.requestFullscreen().catch(() => {});
  }

  function stopPresenting() {
    if (document.fullscreenElement === root.current) void document.exitFullscreen();
    setPresenting(false);
    root.current?.focus();
  }

  function renderSlide(index: number, previewWidth: number) {
    const slide = slides[index];
    return <SlideThumbnail slide={slide} templateElements={deck.templateElementsBySlideId[slide.id] ?? []}
      canvasSize={canvasSize} fieldContext={deck.fieldContext} tableStyleContext={deck.tableStyleContext}
      linkedContent={false} previewWidth={previewWidth} />;
  }

  return <section ref={root} className={css.preview} data-presenting={presenting} tabIndex={0}
    aria-label={title} onKeyDown={(event) => {
      if (event.key === "Escape") {
        if (presenting) stopPresenting();
        else if (drawing) setDrawing(false);
        return;
      }
      if (event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey) return;
      const delta = ["ArrowRight", "PageDown", "ArrowDown", " "].includes(event.key) ? 1
        : ["ArrowLeft", "PageUp", "ArrowUp"].includes(event.key) ? -1 : 0;
      if (delta) { event.preventDefault(); pick(activeSlideIndex + delta); }
    }}>
    {!presenting && <PresentationToolbar title={title} path={path} ready={!!active} drawing={drawing}
      zoom={zoom} onZoom={setZoom} onAnnotate={() => setDrawing(!drawing)} onPresent={present}
      onDownload={onDownload} onShare={onShare} onReload={onReload} />}
    <div className={css.workspace}>
      <div ref={viewport} className={css.viewport} onClick={() => { if (presenting) pick(activeSlideIndex + 1); }}>
        {error ? <Alert variant="danger" className="m-4">{t`Could not open this presentation.`}</Alert>
          : loading || !active ? <p role="status" className={css.notice}>{loading ? t`Loading presentation…` : t`This presentation has no slides.`}</p>
          : width > 0 && <div className={css.stage} style={{ width, aspectRatio: ratio }}>
            {renderSlide(activeSlideIndex, width)}
            {!presenting && <SlideAnnotations key={active.id} slideId={active.id} items={annotations}
              objects={active.elements} canvas={canvasSize} drawing={drawing} onChange={onAnnotationsChange} onFinish={() => setDrawing(false)} />}
          </div>}
      </div>
      {!presenting && !!slides.length && <SlideRail slides={slides.map((slide) => slide.id)} active={activeSlideIndex}
        ratio={ratio} onSelect={pick} render={(index) => renderSlide(index, 110)} />}
      {presenting && <IconButton size="sm" radius="full" variant="outline" className={css.exitPresentation}
        aria-label={t`Exit presentation`} onClick={stopPresenting}><CloseIcon /></IconButton>}
      {drawing && !presenting && <p className={css.floatingNotice} role="status">{t`Select an object or drag to mark an area.`}</p>}
    </div>
  </section>;
}
