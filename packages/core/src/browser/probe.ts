import { CoreError } from "../errors.js";

const probeTimeoutMs = 8_000;
const maxHeadBytes = 256 * 1024;

export interface PageProbe {
  url: string;
  title: string | null;
  favicon: string | null;
  embeddable: boolean;
}

/** 响应头是否允许被其他来源的 iframe 嵌入（X-Frame-Options 与 CSP frame-ancestors）。 */
function allowsEmbedding(headers: Headers) {
  const frameOptions = headers.get("x-frame-options")?.toLowerCase();
  if (frameOptions && /\b(deny|sameorigin)\b/.test(frameOptions)) return false;
  const policy = headers.get("content-security-policy");
  const ancestors = policy
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.toLowerCase().startsWith("frame-ancestors"));
  if (!ancestors) return true;
  const sources = ancestors.split(/\s+/).slice(1);
  return sources.includes("*");
}

async function readHead(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  try {
    while (bytes < maxHeadBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      text += decoder.decode(value, { stream: true });
      if (/<\/head>/i.test(text)) break;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return text;
}

function decodeEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function findTitle(html: string) {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const text = title ? decodeEntities(title).replace(/\s+/g, " ").trim() : "";
  return text || null;
}

function findFavicon(html: string, base: string) {
  for (const tag of html.match(/<link\b[^>]*>/gi) ?? []) {
    if (!/\brel=["']?[^"'>]*\bicon\b/i.test(tag)) continue;
    const href = /\bhref=["']([^"']+)["']/i.exec(tag)?.[1];
    if (!href) continue;
    try {
      return new URL(decodeEntities(href), base).href;
    } catch {
      continue;
    }
  }
  try {
    return new URL("/favicon.ico", base).href;
  } catch {
    return null;
  }
}

export async function probePage(url: string): Promise<PageProbe> {
  let response: Response;
  try {
    response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(probeTimeoutMs),
      headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "Mozilla/5.0 PiDesktop" },
    });
  } catch {
    throw new CoreError("NotFound", "无法访问该网址", "addressUnreachable");
  }
  const html = /html/i.test(response.headers.get("content-type") ?? "") ? await readHead(response) : "";
  if (!html) await response.body?.cancel().catch(() => undefined);
  return {
    url: response.url || url,
    title: findTitle(html),
    favicon: findFavicon(html, response.url || url),
    embeddable: allowsEmbedding(response.headers),
  };
}
