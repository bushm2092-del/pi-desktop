import { useLingui } from "@lingui/react/macro";
import { formatConversationQuotes, splitConversationQuotes, type Message } from "@pi-desktop/protocol";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { CopiedIcon, CopyIcon, PencilIcon } from "@pi-desktop/ui/components/icons";
import { UserMessageBubble } from "@pi-desktop/ui/components/user-message-bubble";
import { useCopyToClipboard } from "@pi-desktop/ui/lib/use-copy-to-clipboard";
import { useState } from "react";
import { Tooltip } from "@pi-desktop/ui/components/tooltip";
import { errorMessage } from "@/i18n/error-message";
import { ChatImagePreview } from "@/components/chat-image";
import { PromptReferenceContent } from "@/components/prompt-reference-content";
import { formatMessageTime } from "./format-time";
import { MessageCommandMenu } from "./message-command-menu";
import { useMessageCommand } from "./use-message-command";
import { UserMessageEditor } from "./user-message-editor";
import { QuoteReferences } from "./side-chat/quote-references";

export function UserMessage({
  message,
  disabled,
  onOpenTree,
}: {
  message: Message;
  disabled?: boolean;
  onOpenTree?: (entryId: string) => void;
}) {
  const { t, i18n } = useLingui();
  const { copied, copy } = useCopyToClipboard();
  const [editing, setEditing] = useState(false);
  const command = useMessageCommand(message, () => setEditing(false));
  const openEditor = () => {
    command.reset();
    setEditing(true);
  };
  const images = message.images?.length ? message.images.map((image, index) => (
    <ChatImagePreview key={index} image={image} alt={t`Attached image ${index + 1}`} />
  )) : null;
  const error = command.error ? errorMessage(command.error) : undefined;
  const entryId = message.entryId;
  const { text, quotes } = splitConversationQuotes(message.content);

  if (editing) {
    return (
      <UserMessageEditor
        initialText={text}
        images={images}
        pending={command.isPending}
        disabled={disabled}
        error={error}
        onSend={(text) => command.mutate({ text: formatConversationQuotes(text, quotes) })}
        onCancel={() => {
          command.reset();
          setEditing(false);
        }}
      />
    );
  }
  return (
    <UserMessageBubble
      images={images}
      actions={
        <div className="flex items-center gap-1">
          {entryId && (
            <MessageCommandMenu
              disabled={disabled || command.isPending}
              error={error}
              onFork={() => command.mutate({ fork: true })}
              onOpenTree={onOpenTree && (() => onOpenTree(entryId))}
            />
          )}
          <IconButton
            variant="transparent"
            size="xs"
            radius="full"
            aria-label={copied ? t`Copied` : t`Copy`}
            onClick={() => copy(text)}
          >
            {copied ? <CopiedIcon /> : <CopyIcon />}
          </IconButton>
          {message.entryId && (
            <Tooltip content={t`Edit and resend`}>
              <IconButton
                variant="transparent"
                size="xs"
                radius="full"
                aria-label={t`Edit and resend`}
                disabled={disabled || command.isPending}
                onClick={openEditor}
              >
                <PencilIcon />
              </IconButton>
            </Tooltip>
          )}
        </div>
      }
      time={formatMessageTime(message.createdAt, i18n)}
    >
      {quotes.length > 0 && <div className="mb-2"><QuoteReferences quotes={quotes} /></div>}
      <PromptReferenceContent text={text} />
    </UserMessageBubble>
  );
}
