import { useLingui } from "@lingui/react/macro";
import { useEffect, useRef } from "react";
import { useConversationContent } from "../use-conversation-content";

export function SideChatPane({ threadId, owner }: { threadId: string; owner: string }) {
  const { t } = useLingui();
  const root = useRef<HTMLElement>(null);
  const { body, composer } = useConversationContent({ threadId, panelOwner: owner });
  useEffect(() => {
    const frame = requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(".cm-content")?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <section
      ref={root}
      aria-label={t`Side chat`}
      data-side-chat-thread={threadId}
      className="flex h-full min-h-0 flex-col bg-surface [--thread-composer-overlap:0px] [--thread-content-margin:var(--padding-row-x)]"
    >
      {body}
      <div className="shrink-0 px-3 pb-3">{composer}</div>
    </section>
  );
}
