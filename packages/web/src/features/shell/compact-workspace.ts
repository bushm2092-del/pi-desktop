import { useSyncExternalStore } from "react";
import { rendererPlatform } from "@pi-desktop/platform/renderer";

const narrowScreen = rendererPlatform.kind === "mobile" ? window.matchMedia("(width < 48rem)") : undefined;

function subscribe(onChange: () => void) {
  narrowScreen?.addEventListener("change", onChange);
  return () => narrowScreen?.removeEventListener("change", onChange);
}

export function isCompactWorkspace() {
  return narrowScreen?.matches ?? false;
}

export function useCompactWorkspace() {
  return useSyncExternalStore(subscribe, isCompactWorkspace);
}
