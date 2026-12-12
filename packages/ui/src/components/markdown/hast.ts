import type { ExtraProps } from "streamdown";
import { normalizeMarkdownFileHref } from "./file-link";

type HastNode = NonNullable<ExtraProps["node"]>;

export function rehypeNormalizeFileLinks() {
  return (tree: { children: unknown[] }) => {
    function visit(node: HastNode) {
      if (node.type !== "element") return;
      if (node.tagName === "a" && typeof node.properties.href === "string") {
        node.properties.href = normalizeMarkdownFileHref(node.properties.href);
      }
      node.children.forEach((child) => visit(child as HastNode));
    }
    tree.children.forEach((child) => visit(child as HastNode));
  };
}

/** 取出 hast 节点下的全部文本。 */
export function hastText(node: { type: string; value?: string; children?: unknown[] } | undefined): string {
  if (!node) return "";
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map((child) => hastText(child as HastNode)).join("");
}

/** 段落是否只包含一张图片。 */
export function isImageOnly(node: HastNode | undefined): boolean {
  const children = node?.children;
  return children?.length === 1 && children[0].type === "element" && children[0].tagName === "img";
}
