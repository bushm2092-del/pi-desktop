import type { DiffLine } from "@pi-desktop/ui/components/diff-view";

const LINE = /^([+\- ])\s*(\d*) ?(.*)$/;

/** 解析 Pi edit 工具的展示 diff：每行是 `+`、`-` 或空格开头，后面跟行号和内容，`...` 表示省略的未改动行。 */
export function parsePatch(patch: string): DiffLine[] {
  const lines: DiffLine[] = [];
  for (const raw of patch.split("\n")) {
    const match = LINE.exec(raw);
    if (!match) continue;
    const [, sign, number, text] = match;
    if (sign === " " && number === "" && text === "...") {
      if (lines.at(-1)?.kind !== "gap") lines.push({ kind: "gap" });
      continue;
    }
    if (number === "") continue;
    lines.push({
      kind: sign === "+" ? "add" : sign === "-" ? "del" : "context",
      lineNumber: Number(number),
      text: text ?? "",
    });
  }
  return lines;
}
