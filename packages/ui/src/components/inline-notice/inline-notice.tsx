import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/utils";

interface InlineNoticeProps extends ComponentProps<"p"> {
  icon?: ReactNode;
}

/** 对话流中的一行状态提示，例如「上下文已自动压缩」「已停止生成」。 */
function InlineNotice({ icon, className, children, ...props }: InlineNoticeProps) {
  return (
    <p className={cn("flex items-center gap-2 text-size-chat text-tertiary", className)} {...props}>
      {icon ? <span className="flex shrink-0 items-center">{icon}</span> : null}
      <span className="min-w-0">{children}</span>
    </p>
  );
}

export { InlineNotice };
export type { InlineNoticeProps };
