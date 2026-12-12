import { parse, type DefaultTreeAdapterMap } from "parse5";
import { npmName, packageKind, type PackageItem } from "@pi-desktop/protocol";
import { source } from "./source.js";

type Node = DefaultTreeAdapterMap["node"];
function* elements(node: Node): Generator<DefaultTreeAdapterMap["element"]> {
  if ("tagName" in node) yield node;
  if ("childNodes" in node) for (const child of node.childNodes) yield* elements(child);
}
function text(node?: Node): string {
  if (!node) return "";
  if ("value" in node) return node.value;
  return "childNodes" in node ? node.childNodes.map(text).join("") : "";
}
export async function piCatalog(query: string, page: number) {
  const url = new URL("https://pi.dev/packages");
  if (query) url.searchParams.set("name", query);
  if (page) url.searchParams.set("page", String(page + 1));
  const document = parse(await source(url.href, 2_000_000, 3500));
  const items: PackageItem[] = [];
  const recent: { name: string; description: string }[] = [];
  for (const el of elements(document)) {
    if (
      !query &&
      !page &&
      el.tagName === "a" &&
      el.attrs.some((a) => a.name === "class" && a.value === "packages-recent-item")
    ) {
      const title = npmName.safeParse(text(el.childNodes[0]));
      if (title.success) recent.push({ name: title.data, description: text(el.childNodes[1]) });
    }
    if (el.tagName !== "article") continue;
    const attrs = Object.fromEntries(el.attrs.map((a) => [a.name, a.value]));
    const name = npmName.safeParse(attrs["data-package-name"]);
    const monthly = Number(attrs["data-package-downloads"]);
    const date = new Date(Number(attrs["data-package-date"]));
    if (!name.success || !Number.isSafeInteger(monthly) || monthly < 0 || !Number.isFinite(date.getTime())) continue;
    const parts = [...elements(el)];
    const byClass = (key: string) =>
      parts.find((n) => n.attrs.some((a) => a.name === "class" && a.value.split(" ").includes(key)));
    const kinds = (attrs["data-package-types"] ?? "").split(" ").flatMap((k) => {
      const p = packageKind.safeParse(k);
      return p.success ? [p.data] : [];
    });
    items.push({
      name: name.data,
      monthly,
      date: date.toISOString(),
      kinds,
      origin: "pi",
      version: "",
      author: text(byClass("packages-meta")?.childNodes[0]),
      description: text(byClass("packages-desc")),
    });
  }
  return { items, recent };
}
