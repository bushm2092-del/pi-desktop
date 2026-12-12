import "streamdown/styles.css";
import "./markdown-tokens.css";
import "katex/dist/katex.min.css";
import {
  cloneElement,
  createElement,
  useMemo,
  isValidElement,
  type ComponentProps,
} from "react";
import { Streamdown, useIsCodeFenceIncomplete, type Components, type ExtraProps, type StreamdownProps } from "streamdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import remarkMath from "remark-math";
import { cn } from "../../lib/utils";
import { remarkGfmLite } from "../../lib/remark-gfm-lite";
import { CodeBlock, languageLabel } from "../code-block/code-block";
import { hastText, isImageOnly, rehypeNormalizeFileLinks } from "./hast";
import { MarkdownDetails, MarkdownSummary } from "./details";
import { MarkdownFileLinksContext, type MarkdownFileLinks } from "./file-mention";
import { MentionLink } from "./mention-link";
import { MermaidBlock } from "./mermaid-block";
import { MarkdownTable, MarkdownTableCell, MarkdownTableHeaderCell } from "./table";
import { TaskCheckbox } from "./task-checkbox";
import { nodeText } from "./text";
import { UnverifiedImage } from "./unverified-image";
import styles from "./markdown.module.css";

type ElementProps<T extends keyof React.JSX.IntrinsicElements> = ComponentProps<T> & ExtraProps;

function styled(tag: string, baseClass: string) {
  return function StyledElement({
    node: _node,
    className,
    ...props
  }: {
    node?: unknown;
    className?: string;
  }) {
    return createElement(tag, { className: cn(baseClass, className), ...props });
  };
}

function Paragraph({ node, className, ...props }: ElementProps<"p">) {
  const media = isImageOnly(node);
  return (
    <p
      className={cn(styles.paragraph, media && cn(styles.mediaParagraph, styles.mediaWideBlock), className)}
      data-markdown-han-text={/\p{Script=Han}/u.test(hastText(node)) ? "true" : undefined}
      data-wide-markdown-block={media ? "true" : undefined}
      data-wide-markdown-block-kind={media ? "image" : undefined}
      {...props}
    />
  );
}

/** 行内代码与围栏代码分别渲染。 */
function InlineCode({ node: _node, className, ...props }: ElementProps<"code">) {
  return (
    <span
      data-markdown-copy="inline-code"
      className={cn(cn(styles.inlineCode, styles.inlineMarkdownIsolate), className)}
      {...props}
    />
  );
}

function FencedCode({ children, className }: ElementProps<"code">) {
  const incomplete = useIsCodeFenceIncomplete();
  const language = /language-([\w+-]+)/.exec(className ?? "")?.[1] ?? "text";
  const code = nodeText(children).replace(/\n$/, "");
  if (language === "mermaid" && !incomplete) return <MermaidBlock source={code} />;
  return <CodeBlock language={languageLabel(language)} code={code}>{children}</CodeBlock>;
}

/** Streamdown uses data-block to route a code child to the fence renderer. Keep raw preformatted HTML intact. */
function Preformatted({ node, children, ...props }: ElementProps<"pre">) {
  const child = node?.children[0];
  if (node?.children.length === 1 && child?.type === "element" && child.tagName === "code" &&
      isValidElement<{ "data-block"?: string }>(children)) {
    return cloneElement(children, { "data-block": "true" });
  }
  return <pre {...props}>{children}</pre>;
}

const components: Components = {
  h1: styled("h1", styles.heading),
  h2: styled("h2", styles.heading),
  h3: styled("h3", styles.heading),
  h4: styled("h4", styles.heading),
  h5: styled("h5", styles.heading),
  h6: styled("h6", styles.heading),
  p: Paragraph,
  blockquote: styled("blockquote", styles.blockquote),
  hr: styled("hr", styles.horizontalRule),
  strong: styled("strong", "font-semibold"),
  ul: ({ node: _node, className, ...props }) => (
    <ul
      className={cn(
        styles.list,
        className?.includes("contains-task-list") ? styles.taskList : styles.unorderedList,
        className,
      )}
      {...props}
    />
  ),
  ol: styled("ol", cn(styles.list, styles.orderedList)),
  li: ({ node: _node, className, ...props }) => (
    <li
      className={cn(styles.listItem, className?.includes("task-list-item") && styles.taskListItem, className)}
      {...props}
    />
  ),
  input: ({ node: _node, type, checked }) =>
    type === "checkbox" ? <TaskCheckbox checked={Boolean(checked)} /> : null,
  a: MentionLink,
  img: UnverifiedImage,
  table: ({ children }) => <MarkdownTable>{children}</MarkdownTable>,
  thead: ({ node: _node, ...props }) => <thead {...props} />,
  tbody: styled("tbody", styles.tableBody),
  tr: styled("tr", styles.tableRow),
  th: MarkdownTableHeaderCell,
  td: MarkdownTableCell,
  details: MarkdownDetails,
  summary: MarkdownSummary,
  span: ({ node: _node, className, ...props }) =>
    className?.includes("katex-display") ? (
      <span className={styles.display} data-math-display="true">
        <span className={className} {...props} />
      </span>
    ) : className?.includes("math-display") ? (
      <span className={cn(styles.display, className)} data-math-display="true" {...props} />
    ) : (
      <span
        className={className}
        data-math-display={className?.includes("math-inline") ? "false" : undefined}
        {...props}
      />
    ),
  div: ({ node: _node, className, ...props }) =>
    className?.includes("math-display") ? (
      <span className={cn(styles.display, className)} data-math-display="true" {...props} />
    ) : (
      <div className={className} {...props} />
    ),
  pre: Preformatted,
  inlineCode: InlineCode,
  code: FencedCode,
  sup: "sup",
  sub: "sub",
  section: "section",
};

/** 在默认白名单基础上保留数学公式标记，并允许 `mark` 标签。 */
const sanitizeSchema = {
  ...defaultSchema,
  protocols: {
    ...defaultSchema.protocols,
    href: [...(defaultSchema.protocols?.href ?? []), "file"],
  },
  tagNames: [...(defaultSchema.tagNames ?? []), "mark"],
  attributes: {
    ...defaultSchema.attributes,
    code: defaultSchema.attributes?.code?.map((rule) =>
      Array.isArray(rule) && rule[0] === "className"
        ? [...rule, "math-inline", "math-display", "no-highlight"]
        : rule,
    ),
  },
};

const remarkPlugins: StreamdownProps["remarkPlugins"] = [remarkGfmLite, remarkMath];
const rehypePlugins = [
  rehypeRaw,
  rehypeNormalizeFileLinks,
  [rehypeSanitize, sanitizeSchema],
  rehypeKatex,
  [rehypeHighlight, { detect: false, ignoreMissing: true }],
] as StreamdownProps["rehypePlugins"];

const previewComponents: Components = {
  ...components,
  a: ({ children }) => <>{children}</>,
  img: ({ alt }) => alt || null,
  p: styled("p", styles.paragraph),
  code: ({ children }) => <pre className="whitespace-pre-wrap">{children}</pre>,
  table: ({ children }) => <table>{children}</table>,
  details: ({ children }) => <div>{children}</div>,
  summary: styled("p", styles.paragraph),
};

interface MarkdownProps {
  children: string;
  streaming?: boolean;
  /** Per-character fade-in duration in milliseconds. Defaults to 300. */
  fadeInDurationMs?: number;
  className?: string;
  fileLinks?: MarkdownFileLinks;
  /** Compact, non-interactive excerpts; embedded media is not loaded. */
  variant?: "message" | "preview";
}

const defaultFadeInDurationMs = 300;
const remend = { linkMode: "text-only" } as const;

/** Preserve the document layout while Streamdown manages the live text and incomplete syntax. */
function Markdown({
  children, className, fileLinks, streaming = false, variant = "message",
  fadeInDurationMs = defaultFadeInDurationMs,
}: MarkdownProps) {
  const duration = Number.isFinite(fadeInDurationMs) && fadeInDurationMs >= 0
    ? fadeInDurationMs : defaultFadeInDurationMs;
  const animation = useMemo(() => ({ animation: "fadeIn", duration, sep: "char" }) as const, [duration]);
  const preview = variant === "preview";
  const live = streaming && !preview;
  return (
    <MarkdownFileLinksContext.Provider value={preview ? undefined : fileLinks}>
      <Streamdown
        className={cn(styles.markdownRoot, className)}
        data-markdown-text-style={preview ? "small" : "assistant-message"}
        mode={live ? "streaming" : "static"}
        isAnimating={live}
        animated={live && duration > 0 && animation}
        parseIncompleteMarkdown={live}
        remend={remend}
        components={preview ? previewComponents : components}
        remarkPlugins={remarkPlugins}
        rehypePlugins={rehypePlugins}
      >
        {children}
      </Streamdown>
    </MarkdownFileLinksContext.Provider>
  );
}

export { Markdown };
export type { MarkdownProps };
export type { MarkdownFileLinks } from "./file-mention";
export type { MarkdownFileLocation, MarkdownFileTarget } from "./file-link";
