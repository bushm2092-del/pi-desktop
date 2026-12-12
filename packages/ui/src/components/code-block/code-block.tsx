import { useLingui } from "@lingui/react/macro";
import { useState, type ReactNode } from "react";
import { cn } from "../../lib/utils";
import { useCopyToClipboard } from "../../lib/use-copy-to-clipboard";
import { IconButton } from "../icon-button/icon-button";
import { CodeIcon, CopiedIcon, CopyIcon, WrapTextIcon } from "../icons/icons";
import styles from "./code-block.module.css";
import markdownStyles from "../markdown/markdown.module.css";

const LANGUAGE_LABELS: Record<string, string> = {
  js: "JavaScript",
  javascript: "JavaScript",
  ts: "TypeScript",
  typescript: "TypeScript",
  tsx: "TSX",
  jsx: "JSX",
  json: "JSON",
  html: "HTML",
  css: "CSS",
  sql: "SQL",
  yaml: "YAML",
  yml: "YAML",
  sh: "Shell",
  shell: "Shell",
  bash: "Bash",
  md: "Markdown",
  cpp: "C++",
  csharp: "C#",
  text: "Text",
  plaintext: "Text",
};

/** 围栏语言标识转成标题栏显示名称，例如 `python` → `Python`。 */
function languageLabel(language: string) {
  return LANGUAGE_LABELS[language.toLowerCase()] ?? language.charAt(0).toUpperCase() + language.slice(1);
}

interface CodeBlockProps {
  /** 标题栏显示的语言名。 */
  language: string;
  /** 用于复制的纯文本。 */
  code: string;
  /** 已高亮的代码节点，缺省时直接显示 `code`。 */
  children?: ReactNode;
  className?: string;
}

/** 围栏代码块：语言标题、自动换行开关、复制代码。 */
function CodeBlock({ language, code, children, className }: CodeBlockProps) {
  const { t } = useLingui();
  const [wrap, setWrap] = useState(false);
  const { copied, copy } = useCopyToClipboard();

  return (
    <div
      data-code-block="true"
      data-markdown-copy="code-block"
      className={cn(
        cn(
          styles.root,
          styles.codeSurface,
          markdownStyles.codeBlock,
          markdownStyles.unwrappedCodeBlock,
          "light relative w-full min-w-0 overflow-clip rounded-(--radius-3xl-base) border border-subtle text-default contain-inline-size",
        ),
        className,
      )}
    >
      <div
        data-markdown-copy="exclude"
        className={cn(
          styles.actionBar,
          styles.stickyActionBar,
          "sticky z-10 flex min-h-12 items-center gap-2 py-1.5 ps-4 pe-1.5 font-sans text-sm font-medium text-default select-none md:ps-5",
        )}
      >
        <CodeIcon />
        <div className="min-w-0 flex-1 truncate">{language}</div>
        <div data-code-block-controls="true" className="ms-auto flex min-w-0 items-center gap-px">
          <IconButton
            variant="transparent"
            size="sm"
            radius="full"
            aria-label={wrap ? t`Turn off word wrap` : t`Turn on word wrap`}
            aria-pressed={wrap}
            selected={wrap}
            onClick={() => setWrap((value) => !value)}
          >
            <WrapTextIcon />
          </IconButton>
          <IconButton
            variant="transparent"
            size="sm"
            radius="full"
            aria-label={t`Copy code`}
            onClick={() => void copy(code)}
          >
            {copied ? <CopiedIcon /> : <CopyIcon />}
          </IconButton>
        </div>
      </div>
      <div
        data-code-block-source="true"
        dir="ltr"
        className={cn(
          cn(
            styles.source,
            "text-size-chat overflow-auto px-4 pt-0 pb-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:px-5",
          ),
          wrap ? "whitespace-pre-wrap" : "whitespace-pre",
        )}
      >
        <code
          className={cn(
            cn(styles.codeContent, "text-(length:--message-code-font-size) block"),
            wrap ? "whitespace-pre-wrap!" : "whitespace-pre!",
          )}
        >
          {children ?? code}
        </code>
      </div>
    </div>
  );
}

export { CodeBlock, languageLabel };
export type { CodeBlockProps };
