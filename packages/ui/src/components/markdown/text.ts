import { isValidElement, type ReactNode } from "react";

/** 递归取出 React 节点里的纯文本，用于复制高亮后的代码。 */
export function nodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  return "";
}
