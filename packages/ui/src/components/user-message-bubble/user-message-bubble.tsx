import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/utils";

interface UserMessageBubbleProps extends Omit<ComponentProps<"div">, "children"> {
  children: ReactNode;
  /** 按附件顺序传入图片元素。 */
  images?: ReactNode;
  actions?: ReactNode;
  time?: string;
}

function UserMessageBubble({ children, images, actions, time, className, ...props }: UserMessageBubbleProps) {
  return (
    <div
      {...props}
      data-conversation-role="user"
      className={cn("group/user-message flex w-full flex-col items-end gap-1", className)}
    >
      <div className="max-w-[85%] min-w-0 overflow-hidden rounded-2xl bg-(--color-background-user-message) px-(--thread-content-margin) py-2.5 text-start break-words text-(--color-text-user-message)">
        {images ? (
          <div className="mb-2 flex flex-wrap items-start gap-2 [&>img]:h-auto [&>img]:max-h-20 [&>img]:max-w-[min(100%,5rem)] [&>img]:rounded-lg [&>img]:object-contain">
            {images}
          </div>
        ) : null}
        <div className="text-size-chat leading-relaxed whitespace-pre-wrap" dir="auto">
          {children}
        </div>
      </div>
      {actions || time ? (
        <div className="mx-1 flex flex-row-reverse items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover/user-message:opacity-100 has-[[aria-haspopup=menu][aria-expanded=true]]:opacity-100">
          {actions}
          {time ? <span className="me-1.5 text-xs text-tertiary">{time}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

export { UserMessageBubble };
