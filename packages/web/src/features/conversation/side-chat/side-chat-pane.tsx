import { useLingui } from "@lingui/react/macro";
import { composerView } from "./quote-drafts";
import { useEffect } from "react";
import { useConversationContent } from "../use-conversation-content";

export function SideChatPane({ threadId, owner }: { threadId: string; owner: string | null }) {
  const { t } = useLingui();
  const { body, composer } = useConversationContent({ threadId, panelOwner: owner });
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const view = composerView(threadId);
      if (!view) return;
      view.dispatch({ selection: { anchor: view.state.doc.length }, scrollIntoView: true });
      view.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [threadId]);
  return (
    <section
      aria-label={t`Side chat`}
      data-side-chat-thread={threadId}
      className="@container flex h-full min-h-0 min-w-0 flex-col bg-surface [--thread-composer-overlap:0px] [--thread-content-margin:var(--padding-row-x)]"
    >
      {body}
      <div className="shrink-0 px-3 pb-3">{composer}</div>
    </section>
  );
}
