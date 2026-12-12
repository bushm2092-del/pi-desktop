import { parseWebAddress } from "@pi-desktop/browser/runtime";
import { remarkGfmLite } from "@pi-desktop/ui/lib/remark-gfm-lite";
import remarkParse from "remark-parse";
import { unified } from "unified";

const parser = unified().use(remarkParse).use(remarkGfmLite);
type Node = ReturnType<typeof parser.parse>["children"][number];

function label(node: Node): string {
  if ("children" in node) return node.children.map(label).join("");
  if (node.type === "text" || node.type === "inlineCode") return node.value;
  return "";
}

export function websitePreviews(markdown: string) {
  const previews = new Map<string, { url: string; title: string }>();
  if (!/(?:https?:\/\/|www\.)/i.test(markdown)) return [];
  const definitions = new Map<string, string>();
  const links: Extract<Node, { type: "link" | "linkReference" }>[] = [];
  function visit(node: Node) {
    if (node.type === "definition") {
      if (!definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
    } else if (node.type === "link" || node.type === "linkReference") {
      links.push(node);
    } else if ("children" in node) node.children.forEach(visit);
  }
  parser.parse(markdown).children.forEach(visit);
  for (const link of links) {
    const target = link.type === "link" ? link.url : definitions.get(link.identifier);
    if (!target) continue;
    const text = label(link).trim();
    const bare = text === target || target === `http://${text}`;
    const url = parseWebAddress(bare ? target.replace(/[。，、；：！？）】》」』]+$/u, "") : target);
    if (!url || previews.has(url.href)) continue;
    previews.set(url.href, { url: url.href, title: !bare && text ? text : url.host });
  }
  return [...previews.values()];
}
