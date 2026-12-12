import { Children, isValidElement, type ComponentProps } from "react";
import type { ExtraProps } from "streamdown";
import { cn } from "../../lib/utils";
import { ChevronRightIcon } from "../icons/icons";

function MarkdownSummary({
  node: _node,
  className,
  children,
  ...props
}: ComponentProps<"summary"> & ExtraProps) {
  return (
    <summary
      className={cn(
        "text-size-chat flex cursor-interaction list-none items-center gap-1.5 font-medium text-default marker:hidden [&::-webkit-details-marker]:hidden",
        className,
      )}
      {...props}
    >
      <ChevronRightIcon className="size-3.5 shrink-0 transition-transform group-open:rotate-90" />
      {children}
    </summary>
  );
}

/** 折叠区：摘要行加内容区。 */
function MarkdownDetails({
  node: _node,
  className,
  children,
  ...props
}: ComponentProps<"details"> & ExtraProps) {
  const items = Children.toArray(children);
  const summary = items.find((item) => isValidElement(item) && item.type === MarkdownSummary);
  const content = items.filter((item) => item !== summary && !(typeof item === "string" && !item.trim()));
  return (
    <details
      className={cn(
        "group my-3 rounded-xl border border-[color-mix(in_srgb,var(--color-border)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-surface-secondary)_15%,transparent)] px-4 py-3",
        className,
      )}
      {...props}
    >
      {summary}
      <div className="pt-2">{content}</div>
    </details>
  );
}

export { MarkdownDetails, MarkdownSummary };
