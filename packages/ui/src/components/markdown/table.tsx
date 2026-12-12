import { useLingui } from "@lingui/react/macro";
import { Children, useRef, type ComponentProps, type ReactNode } from "react";
import type { ExtraProps } from "streamdown";
import { cn } from "../../lib/utils";
import { useCopyToClipboard } from "../../lib/use-copy-to-clipboard";
import { IconButton } from "../icon-button/icon-button";
import { CopiedIcon, CopyIcon } from "../icons/icons";
import styles from "./markdown.module.css";

function MarkdownTable({ children }: { children?: ReactNode }) {
  const { t } = useLingui();
  const tableRef = useRef<HTMLTableElement>(null);
  const { copied, copy } = useCopyToClipboard();

  const copyTable = () => {
    const rows = Array.from(tableRef.current?.rows ?? []);
    void copy(rows.map((row) => Array.from(row.cells, (cell) => cell.innerText).join("\t")).join("\n"));
  };

  return (
    <div
      className={cn(styles.tableContainer, "group/app-widget")}
      data-markdown-table="true"
      data-wide-block=""
    >
      <div className={styles.tableScroller} data-horizontal-scroll="true">
        <div className={styles.tableWrapper}>
          <table ref={tableRef} className={styles.table}>
            {children}
          </table>
        </div>
      </div>
      <div
        data-block-actions="true"
        data-markdown-copy="exclude"
        className="pointer-events-none absolute end-0 top-0 z-50 flex w-fit items-center gap-1 rounded-full bg-surface p-0.5 text-tertiary opacity-0 select-none focus-within:pointer-events-auto focus-within:opacity-100 group-hover/app-widget:pointer-events-auto group-hover/app-widget:opacity-100"
      >
        <IconButton variant="transparent" size="sm" radius="full" aria-label={t`Copy table`} onClick={copyTable}>
          {copied ? <CopiedIcon /> : <CopyIcon />}
        </IconButton>
      </div>
    </div>
  );
}

function MarkdownTableCell({
  node: _node,
  className,
  children,
  ...props
}: ComponentProps<"td"> & ExtraProps) {
  const single = Children.count(children) === 1;
  return (
    <td className={cn(styles.tableCell, single && cn(), className)} data-col-size="sm" {...props}>
      {children}
    </td>
  );
}

function MarkdownTableHeaderCell({
  node: _node,
  className,
  children,
  ...props
}: ComponentProps<"th"> & ExtraProps) {
  const single = Children.count(children) === 1;
  return (
    <th className={cn(styles.tableHeaderCell, single && cn(), className)} data-col-size="sm" {...props}>
      {children}
    </th>
  );
}

export { MarkdownTable, MarkdownTableCell, MarkdownTableHeaderCell };
