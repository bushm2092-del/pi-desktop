import { useContext, type ComponentProps } from "react";
import type { ExtraProps } from "streamdown";
import { cn } from "../../lib/utils";
import { GitHubMarkIcon } from "../icons/icons";
import { markdownFileTarget } from "./file-link";
import { MarkdownFileIcon, MarkdownFileLineLabel, MarkdownFileLinksContext, MarkdownFileMention } from "./file-mention";
import styles from "./mention-link.module.css";
import markdownStyles from "./markdown.module.css";

const GITHUB_HOST = /(^|\.)github\.com$/;

function hostIcon(href: string | undefined) {
  if (!href) return null;
  try {
    return GITHUB_HOST.test(new URL(href).hostname) ? <GitHubMarkIcon viewBox="1 1 18 18" /> : null;
  } catch {
    return null;
  }
}

/** 行内链接以「提及」样式渲染。 */
export function MentionLink({
  node: _node,
  className,
  href,
  children,
  ...props
}: ComponentProps<"a"> & ExtraProps) {
  const files = useContext(MarkdownFileLinksContext);
  const target = href ? markdownFileTarget(href) : undefined;
  const icon = target ? files?.renderIcon?.(target) ?? <MarkdownFileIcon /> : hostIcon(href);
  const mention = (
    <span
      className={styles.mention}
      data-appearance="inline-mention"
      data-markdown-file-mention={target ? "" : undefined}
      data-font-weight="medium"
      data-layout="inline-flow"
      data-tone="accent"
      data-underline-on-hover=""
    >
      {icon && (
        <span aria-hidden="true" data-markdown-copy="exclude" className={styles.iconSlot}>
          {icon}
        </span>
      )}
      <span className={styles.label}>
        <span>{children}</span>
      </span>
      {target?.location && <MarkdownFileLineLabel line={target.location.line} label={children} />}
    </span>
  );
  const mentionClass = cn(cn(markdownStyles.externalMarkdownLink, styles.inlineMentionFocusRing), className);
  if (target && files) {
    return (
      <MarkdownFileMention target={target} files={files} className={mentionClass} title={props.title}>
        {mention}
      </MarkdownFileMention>
    );
  }
  if (href && /^file:/i.test(href)) return mention;

  return (
    <a
      data-inline-mention-interactive=""
      data-state="closed"
      className={mentionClass}
      rel="noopener noreferrer"
      target="_blank"
      href={href}
      {...props}
    >
      {mention}
    </a>
  );
}
