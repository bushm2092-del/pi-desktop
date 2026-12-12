import { startupOverlayId, startupReadyEvent } from "@pi-desktop/platform/loading";

export function revealWorkspace() {
  const overlay = document.getElementById(startupOverlayId);
  if (!overlay || overlay.hasAttribute("data-leaving")) return;
  overlay.setAttribute("data-leaving", "");
  overlay.setAttribute("aria-hidden", "true");
  window.dispatchEvent(new Event(startupReadyEvent));

  const reducedMotion = document.documentElement.dataset.reducedMotion === "true"
    || matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion || document.hidden) {
    overlay.remove();
    return;
  }

  const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 180,
    easing: "ease-out",
    fill: "forwards",
  });
  const remove = () => overlay.remove();
  void fade.finished.then(remove, remove);
}
