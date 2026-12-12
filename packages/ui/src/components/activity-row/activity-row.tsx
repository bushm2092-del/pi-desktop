import { Children, type ReactNode } from "react";
import { Collapsible } from "radix-ui";
import { cn } from "../../lib/utils";
import { ChevronRightIcon } from "../icons/icons";
import "./activity-shimmer.css";

interface ActivityRowProps {
  /** 摘要文字左侧的图标。 */
  icon?: ReactNode;
  /** 单行摘要，例如「编辑了文件读取文件运行了命令」。 */
  summary: ReactNode;
  running?: boolean;
  /** 摘要右侧的附加内容，例如增删行数；位于展开箭头之前。 */
  trailing?: ReactNode;
  /** 展开后显示的明细；不传则整行不可展开。 */
  children?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

const rowClass = "min-w-0 text-[14px]/[21px] text-tertiary";

/** 对话里的一行活动摘要：灰色图标加文字，悬停变深并露出箭头，点击展开明细。 */
function ActivityRow({
  icon,
  summary,
  running,
  trailing,
  children,
  defaultOpen,
  open,
  onOpenChange,
  className,
}: ActivityRowProps) {
  const content = (
    <span className="inline-flex min-w-0 items-center gap-2">
      {icon ? <span className="flex shrink-0 items-center">{icon}</span> : null}
      <span className={cn("min-w-0 truncate", running && "activity-shimmer")}>{summary}</span>
      {trailing ? <span className="flex shrink-0 items-center gap-1.5 text-sm">{trailing}</span> : null}
    </span>
  );

  const details = Children.toArray(children);
  if (!details.length) {
    return <div className={cn(rowClass, "group/activity flex hover:text-default", className)}>{content}</div>;
  }

  return (
    <Collapsible.Root
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange}
      className={cn(rowClass, "flex flex-col items-start", className)}
    >
      <Collapsible.Trigger className="group/activity no-drag inline-flex max-w-full min-w-0 cursor-interaction items-center gap-1 rounded-md select-none hover:text-default focus:text-default focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
        {content}
        <ChevronRightIcon className="size-3.5 shrink-0 opacity-0 transition-[rotate,opacity] duration-basic group-hover/activity:opacity-100 group-focus-visible/activity:opacity-100 group-data-[state=open]/activity:rotate-90 group-data-[state=open]/activity:opacity-100 motion-reduce:transition-none" />
      </Collapsible.Trigger>
      <Collapsible.Content className="w-full min-w-0">{details}</Collapsible.Content>
    </Collapsible.Root>
  );
}

export { ActivityRow };
export type { ActivityRowProps };
