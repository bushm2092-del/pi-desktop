import type { ComponentProps, ReactNode } from "react";
import { cn } from "../../lib/utils";

interface AssistantMessageLayoutProps extends ComponentProps<"div"> {
  assistantLabel: string;
  header?: ReactNode;
  footer?: ReactNode;
}

function AssistantMessageLayout({
  assistantLabel,
  header,
  children,
  footer,
  className,
  ...props
}: AssistantMessageLayoutProps) {
  return (
    <div {...props} className={cn("group/assistant flex w-full min-w-0 flex-col", className)}>
      <h4 className="sr-only" data-conversation-role="assistant">
        {assistantLabel}
      </h4>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true" />
      {header ? <div className="mb-4 empty:hidden">{header}</div> : null}
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
      {footer ? <div className="mt-1.5 empty:hidden">{footer}</div> : null}
    </div>
  );
}

export { AssistantMessageLayout };
