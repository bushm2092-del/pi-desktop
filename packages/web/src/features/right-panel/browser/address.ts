const bareHost = /^(localhost|\d{1,3}(\.\d{1,3}){3}|[^\s/]+\.[a-z][a-z0-9-]*)(:\d+)?([/?#].*)?$/i;
const localHost = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:\d+)?([/?#].*)?$/i;

/** 地址栏输入转成可加载的 http(s) 地址；无法识别为网址时返回 `null`。 */
export function normalizeAddress(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(text)
    ? text
    : bareHost.test(text)
      ? `${localHost.test(text) ? "http" : "https"}://${text}`
      : null;
  return candidate ? (parseWebAddress(candidate)?.href ?? null) : null;
}

/** 地址栏展示用的域名，去掉 `www.`。 */
export function displayHost(url: string | undefined) {
  if (!url) return "";
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return url;
  }
}
import { parseWebAddress } from "@pi-desktop/browser";
