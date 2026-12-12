import { useEffect, useId, useState } from "react";
import { CodeBlock } from "../code-block/code-block";
import styles from "./mermaid-block.module.css";
import markdownStyles from "./markdown.module.css";
import { cn } from "../../lib/utils";

type Mermaid = typeof import("mermaid").default;

let mermaidPromise: Promise<Mermaid> | undefined;

/** 图表是内联 SVG，样式直接引用主题变量，随浅色和深色主题切换。 */
const THEME_CSS = `
  .node text { font-size: 14px; font-weight: 600 !important; fill: var(--color-text-info-soft); }
  .edgeLabels text { font-size: 13px; font-weight: 600; letter-spacing: -0.08px; fill: var(--color-text-info-soft); }
  .node tspan, .edgeLabels tspan { font-weight: 600 !important; }
  .edgeLabel .label rect { opacity: 1; rx: 13px; ry: 13px; fill: var(--color-surface); stroke: var(--color-border); stroke-width: 1px; }
  .node rect, .node circle, .node ellipse, .node polygon, .node path { fill: var(--color-background-info-soft-alpha); stroke: var(--color-border); stroke-width: 1px; }
  .node rect { rx: 16px; ry: 16px; }
  .mermaid-decision .label-container { fill: var(--color-surface); stroke: var(--color-border); stroke-dasharray: 2, 2; }
  .edgePaths .flowchart-link { stroke: var(--color-text-tertiary); stroke-width: 1px; stroke-linecap: round; stroke-linejoin: round; }
  .marker { fill: var(--color-text-tertiary); stroke: var(--color-text-tertiary); }
`;

/** 判断节点 `X{"文字"}` 改成带 mermaid-decision 类的圆角矩形，与参考一致。 */
function decisionAsRect(source: string) {
  const ids: string[] = [];
  const result = source.replace(/(\b\w+)\{("[^"]*"|[^{}\n]*)\}/g, (_, id: string, label: string) => {
    ids.push(id);
    return `${id}@{ shape: rect, label: ${label.startsWith('"') ? label : `"${label}"`} }`;
  });
  return ids.length ? `${result}\nclass ${ids.join(",")} mermaid-decision` : result;
}

/** 按需加载 Mermaid 并只初始化一次。 */
function loadMermaid() {
  mermaidPromise ??= Promise.all([import("mermaid"), import("@mermaid-js/layout-elk")]).then(
    ([{ default: mermaid }, { default: elkLayouts }]) => {
      mermaid.registerLayoutLoaders(elkLayouts);
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "base",
        look: "classic",
        layout: "elk",
        htmlLabels: false,
        fontFamily: '-apple-system, "system-ui", "Segoe UI", sans-serif',
        themeVariables: { fontSize: "14px" },
        themeCSS: THEME_CSS,
        flowchart: { useMaxWidth: false, htmlLabels: false, padding: 20, curve: "rounded" },
      });
      return mermaid;
    },
  );
  return mermaidPromise;
}

/** 让图表按自身宽度显示，超出容器时等比缩小。 */
function styleSvg(svg: string) {
  return svg.replace(
    'class="flowchart"',
    'class="flowchart inline-block h-auto w-auto max-w-full select-text"',
  );
}

/** Mermaid 图表；源码有语法错误时退回普通代码块。 */
export function MermaidBlock({ source }: { source: string }) {
  const id = `mermaid-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [svg, setSvg] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    loadMermaid()
      .then((mermaid) => mermaid.render(id, decisionAsRect(source)))
      .then((result) => !cancelled && setSvg(styleSvg(result.svg)))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [id, source]);

  if (failed) return <CodeBlock language="mermaid" code={source} />;

  return (
    <div
      className={cn(
        styles.mermaidBlock,
        markdownStyles.mermaidWideBlock,
        markdownStyles.codeBlock,
        "group/app-widget relative",
      )}
      data-markdown-copy="code-block"
      data-wide-markdown-block="true"
      data-wide-markdown-block-kind="mermaid"
    >
      <div className="relative isolate flex min-h-60 w-full items-center justify-center">
        <div className="flex h-full min-h-60 w-full items-center justify-center overflow-hidden rounded-lg">
          <div
            className="contents"
            data-mermaid-render-status={svg ? "ready" : "loading"}
            dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
          />
        </div>
      </div>
    </div>
  );
}
