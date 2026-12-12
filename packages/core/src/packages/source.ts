import { CoreError } from "../errors.js";

// Bounded cache for public catalog data only. Share concurrent requests across clients.
const cache = new Map<string, { expires: number; value: Promise<string>; size: number }>();
let bytes = 0;
function drop(key: string) {
  const entry = cache.get(key);
  if (entry) {
    bytes -= entry.size;
    cache.delete(key);
  }
}
async function read(url: string, limit: number, timeout: number) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout), redirect: "error" });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error("Package request failed");
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.byteLength;
    if (size > limit) throw new Error("Package response too large");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}
export function source(url: string, limit = 4_000_000, timeout = 10000) {
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return hit.value;
  drop(url);
  const value = read(url, limit, timeout);
  const entry = { value, size: 0, expires: Date.now() + 600_000 };
  cache.set(url, entry);
  void value.then(
    (text) => {
      if (cache.get(url) !== entry) return;
      entry.size = text.length * 2;
      bytes += entry.size;
      while (bytes > 32_000_000 || cache.size > 150) drop(cache.keys().next().value!);
    },
    () => {
      if (cache.get(url) === entry) drop(url);
    },
  );
  return value;
}
export async function packageData<T>(load: () => Promise<T>) {
  try {
    return await load();
  } catch {
    throw new CoreError("Conflict", "Package data unavailable", "packageFetchFailed");
  }
}
