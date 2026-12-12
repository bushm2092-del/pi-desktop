import { useLingui } from "@lingui/react/macro";
import type { Thread } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { SessionTreeIcon } from "@pi-desktop/ui/components/icons";
import { Markdown } from "@pi-desktop/ui/components/markdown";
import { Popover, PopoverContent, PopoverTrigger } from "@pi-desktop/ui/components/popover";
import { Spinner } from "@pi-desktop/ui/components/spinner";
import { useState } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useRightPanelStore } from "../../right-panel/store";
import { collectFileChanges } from "../file-changes";
import { useFullMessages } from "../use-full-messages";

export function SideChatArtifactPreview({ thread, owner }: { thread: Thread; owner: string }) {
  const { t } = useLingui();
  const [open, setOpen] = useState(false);
  const messages = useFullMessages(thread.id, open);
  const untitled = thread.title === "新聊天";
  const title = untitled ? t`Side chat` : thread.title;
  const reply = messages.data?.findLast((message) => message.role === "assistant" && message.content.trim());
  const files = collectFileChanges((messages.data ?? []).flatMap((message) => message.tools ?? []));

  function openChat() {
    setOpen(false);
    useRightPanelStore.getState().openSideChat(owner, thread.id);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button size="sm" variant="outline" className="max-w-full min-w-0 self-start">
          <SessionTreeIcon />
          <span className="truncate">{untitled ? t`Side chat preview` : t`Preview side chat: ${title}`}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={t`Side chat preview`}
        className="grid w-[min(22rem,calc(100vw-1rem))] gap-2 p-3"
      >
        <div className="truncate text-sm font-semibold" title={title}>{title}</div>
        {messages.isPending && <Spinner label={t`Loading…`} />}
        {messages.error && <Alert variant="danger">{errorMessage(messages.error)}</Alert>}
        {reply ? (
          <div className="max-h-40 overflow-auto text-sm text-secondary">
            <Markdown variant="preview">{reply.content}</Markdown>
          </div>
        ) : null}
        {files.length > 0 && (
          <div className="grid max-h-32 gap-1 overflow-auto">
            {files.map(({ path }) => (
              <Button key={path} size="sm" variant="outline" title={path} className="min-w-0"
                onClick={() => {
                  setOpen(false);
                  useRightPanelStore.getState().openFile({ projectId: thread.projectId, threadId: thread.id, path }, undefined, owner);
                }}
              >
                <span className="truncate">{path.split(/[\\/]/).at(-1)}</span>
              </Button>
            ))}
          </div>
        )}
        <Button size="sm" variant="outline" onClick={openChat}>{t`Open side chat`}</Button>
      </PopoverContent>
    </Popover>
  );
}
