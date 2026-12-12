import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { useLayoutEffect, type RefObject } from "react";

export function useMobileViewport(frame: RefObject<HTMLDivElement | null>) {
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const element = frame.current;
    if (rendererPlatform.kind !== "mobile" || !viewport || !element) return;

    const property = "--pi-mobile-visible-height";
    const resize = () => {
      // Native resizing and the visible WebView viewport can both reflect the keyboard.
      if (viewport.scale === 1 && viewport.height > 0) {
        element.style.setProperty(property, `${viewport.height}px`);
      } else {
        element.style.removeProperty(property);
      }
    };
    resize();
    viewport.addEventListener("resize", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      element.style.removeProperty(property);
    };
  }, [frame]);
}
