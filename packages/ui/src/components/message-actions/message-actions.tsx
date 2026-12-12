import type { ReactNode } from "react";
import { cn } from "../../lib/utils";
import { IconButton, type IconButtonProps } from "../icon-button/icon-button";

interface MessageActionsProps {
  children: ReactNode;
  /** 右侧时间，悬停或聚焦时显示。 */
  time?: string;
  trailing?: ReactNode;
  isLatest?: boolean;
  className?: string;
}

/** 助手消息底部的操作栏。 */
function MessageActions({ children, time, trailing, isLatest, className }: MessageActionsProps) {
  return (
    <div
      className={cn(
        "flex min-h-5 flex-wrap items-center",
        !isLatest &&
          "opacity-0 group-focus-within/assistant:opacity-100 group-hover/assistant:opacity-100 has-[[aria-haspopup=menu][aria-expanded=true]]:opacity-100 [@media(hover:none)]:opacity-100",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-0.5">{children}</div>
      {time && (
        <span className="ms-1.5 shrink-0 text-[12px]/4 text-tertiary opacity-0 group-focus-within/assistant:opacity-100 group-hover/assistant:opacity-100">
          {time}
        </span>
      )}
      {trailing}
    </div>
  );
}

function MessageActionButton({ className, ...props }: Omit<IconButtonProps, "size" | "radius" | "variant">) {
  return (
    <IconButton {...props} variant="transparent" size="xs" className={cn("size-6.5 rounded-md", className)} />
  );
}

export { MessageActionButton, MessageActions };
export type { MessageActionsProps };
