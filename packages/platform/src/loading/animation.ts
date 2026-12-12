import { landingSequence } from "./mark.ts";

// Inline script for the pre-bundle HTML and the mobile WebView. Keep it independent
// of module loaders, network access and function serialization in production builds.
export function startupAnimation(rootId: string, readyEvent: string, frameMessage: string) {
  return `(() => {
    const root = document.getElementById(${JSON.stringify(rootId)});
    const canvas = root.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const blocks = ${JSON.stringify(landingSequence())};
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const theme = matchMedia("(prefers-color-scheme: dark)");
    const clearDuration = .54;
    let dark, elapsed = 0, last = 0, frame = 0;

    function clamp(x) { return Math.min(1, Math.max(0, x)); }
    function smooth(x) {
      x = clamp(x);
      return x*x*x*(10 + x*(-15 + 6*x));
    }

    function hints(t) {
      ctx.save();
      ctx.fillStyle = dark ? "#b7d3ee" : "#5f7790";
      const opacity = .24 * smooth(t/.48) * (1 - smooth((t-4.29)/.75));
      for (let x = -4.5; x <= 4.5; x += .5) {
        for (let y = -7; y <= 1.5; y += .5) {
          ctx.globalAlpha = opacity * clamp((4.6-Math.abs(x))/2) * clamp((y+7)/2) * clamp((1.5-y)/2);
          ctx.fillRect(x-.021, y-.021, .042, .042);
        }
      }
      ctx.lineWidth = .035;
      ctx.setLineDash([.09, .09]);
      for (const b of blocks) {
        if (t < b.start || t >= b.end) continue;
        ctx.globalAlpha = (dark ? .6 : .36) * smooth((t-b.start)/.17) * smooth((b.end-t)/.21);
        ctx.strokeStyle = b.color;
        ctx.strokeRect(b.x-2.95, -b.y-.95, .9, .9);
      }
      ctx.restore();
    }

    function draw(t) {
      ctx.clearRect(-6, -8, 12, 12);
      if (t < 5.04) hints(t);
      const size = .936 + .064 * smooth((t-5.06)/.42);
      const fade = 1 - smooth((t-5.96)/.4);
      for (const b of blocks) {
        if (t < b.start || (b.clear && t >= b.clear + clearDuration)) continue;
        const p = clamp((t-b.start)/(b.end-b.start));
        const angle = b.rotation * Math.PI/2 * (1-smooth((p-.025)/(b.rotation === -1 ? .63 : .81)));
        const height = (5.86-b.cy) * (1-p*p*(1.8+.4*p-1.2*p*p));
        const x = b.x-b.cx, y = b.y-b.cy;
        const u = b.cx-2.5 + x*Math.cos(angle) - y*Math.sin(angle) + b.slide*(1-smooth((p-.025)/.83));
        let v = b.cy+.5 + y*Math.cos(angle) + x*Math.sin(angle) + height;
        const contact = clamp((t-b.end)/.16);
        const squeeze = .064 * Math.sin(Math.PI*contact)**2 * (1-contact);
        v -= (b.y-b.base+.5)*squeeze;
        for (const time of b.falls) v -= smooth((t-time)/clearDuration);
        const cleared = b.clear ? smooth((t-b.clear)/clearDuration) : 0;
        ctx.save();
        ctx.translate(u, -v);
        ctx.rotate(-angle);
        ctx.translate(0, cleared*.468);
        ctx.scale(1, (1-cleared)*(1-squeeze));
        ctx.globalAlpha = smooth(p/.29)*fade;
        ctx.fillStyle = b.color;
        ctx.fillRect(-size/2, -size/2, size, size);
        ctx.restore();
      }
    }

    function tick(now) {
      elapsed = (elapsed + Math.min(50, now-last)) % 6400;
      last = now;
      draw(elapsed/1000);
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (!ctx || document.hidden) return;
      dark = getComputedStyle(root).colorScheme === "dark" ||
        (getComputedStyle(root).colorScheme === "light dark" && theme.matches);
      const size = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2.5));
      if (!size) return;
      if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
      const scale = size * 44/480;
      ctx.setTransform(scale, 0, 0, scale, size/2, size*328/480);
      const still = motion.matches || document.documentElement.dataset.reducedMotion === "true";
      draw(still ? 5.7 : elapsed/1000);
      if (!still) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    const preferences = new MutationObserver(sync);
    preferences.observe(document.documentElement, { attributes: true, attributeFilter: ["data-reduced-motion", "data-pi-startup-theme"] });
    motion.addEventListener("change", sync);
    theme.addEventListener("change", sync);
    window.addEventListener("resize", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener(${JSON.stringify(readyEvent)}, () => {
      cancelAnimationFrame(frame);
      preferences.disconnect();
      motion.removeEventListener("change", sync);
      theme.removeEventListener("change", sync);
      window.removeEventListener("resize", sync);
      document.removeEventListener("visibilitychange", sync);
    }, { once: true });
    sync();
    requestAnimationFrame(() => window.ReactNativeWebView?.postMessage(${JSON.stringify(frameMessage)}));
  })();`;
}
