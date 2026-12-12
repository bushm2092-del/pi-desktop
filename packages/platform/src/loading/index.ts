import { themeStorageKey } from "../theme.ts";
import { startupAnimation } from "./animation.ts";

export const startupOverlayId = "pi-startup-loading";
export const startupReadyEvent = "pi:startup-ready";
export const startupFrameMessage = "pi:startup-painted";

export const startupMarkup = `<style>
#${startupOverlayId}{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:var(--color-surface,light-dark(#fff,#181818));color-scheme:light dark;pointer-events:none}
html[data-pi-startup-theme="light"] #${startupOverlayId}{color-scheme:light}
html[data-pi-startup-theme="dark"] #${startupOverlayId}{color-scheme:dark}
#${startupOverlayId} canvas{display:block;width:min(100vw,100vh,660px);aspect-ratio:1;height:auto}
</style>
<div id="${startupOverlayId}" role="status" aria-label="Loading"><canvas width="480" height="480" aria-hidden="true"></canvas></div>
<script>${startupAnimation(startupOverlayId, startupReadyEvent, startupFrameMessage)}</script>`;

// Runs before the overlay is parsed, including when the application bundle is still loading.
export const workspaceStartupMarkup = `<script>(() => {
  const root = document.documentElement;
  let theme = document.querySelector('meta[name="pi-theme"]')?.content;
  if (!theme) {
    try { theme = localStorage.getItem(${JSON.stringify(themeStorageKey)}); } catch {}
  }
  if (theme !== "light" && theme !== "dark" && theme !== "system") theme = root.dataset.theme;
  root.dataset.piStartupTheme = theme;
  if (theme === "system") {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => { root.dataset.theme = media.matches ? "dark" : "light"; };
    apply();
    media.addEventListener("change", apply);
    window.addEventListener(${JSON.stringify(startupReadyEvent)}, () => media.removeEventListener("change", apply), { once: true });
  } else {
    root.dataset.theme = theme;
  }
})();</script>${startupMarkup}`;

export function startupDocument(theme: "light" | "dark" | "system" = "system") {
  return `<!doctype html>
<html lang="en"${theme === "system" ? "" : ` data-pi-startup-theme="${theme}"`}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline'">
  <title>Pi</title>
</head>
<body>${startupMarkup}</body>
</html>`;
}
