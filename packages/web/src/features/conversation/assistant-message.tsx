import { errorMessage } from "@/i18n/error-message";
import type { Message } from "@pi-desktop/protocol";
import { WebsitePreviewCard } from "@pi-desktop/ui/components/website-preview-card";
import { websitePreviews } from "./website-previews";
import { FileChangesCard } from "@pi-desktop/ui/components/file-changes-card";
import { speakText } from "@pi-desktop/ui/lib/speak-text";
import { useCopyToClipboard } from "@pi-desktop/ui/lib/use-copy-to-clipboard";
import { useRightPanelStore } from "../right-panel/store";
import { useMarkdownFileLinks } from "../right-panel/files/use-markdown-file-links";
import { AgentMessage } from "./agent-message";
import { collectFileChanges } from "./file-changes";
import { splitBlocks } from "./message-blocks";
import { useMessageCommand } from "./use-message-command";

function prepareMessage(message: Message) {
  const blocks = splitBlocks(message);
  const answer = blocks.findLast((block) => block.type === "markdown");
  const previews = message.status === "streaming" ? [] : websitePreviews(answer?.markdown ?? "");
  return { blocks, previews, fileChanges: collectFileChanges(message.tools ?? []) };
}

const prepared = new WeakMap<Message, ReturnType<typeof prepareMessage>>();

function messageParts(message: Message) {
  const cached = prepared.get(message);
  if (cached) return cached;
  const parts = prepareMessage(message);
  if (message.status !== "streaming") prepared.set(message, parts);
  return parts;
}

export function AssistantMessage({
  message,
  disabled,
  isLatest,
  hasFollowingContent,
  projectId,
}: {
  message: Message;
  disabled?: boolean;
  isLatest: boolean;
  hasFollowingContent: boolean;
  projectId: string | null;
}) {
  const { copied, copy } = useCopyToClipboard();
  const command = useMessageCommand(message);
  const openFile = useRightPanelStore((state) => state.openFile);
  const openTab = useRightPanelStore((state) => state.openTab);
  const openMessageFile = (path: string, patch?: string) =>
    openFile({ path, patch, projectId, threadId: message.threadId, messageId: message.id });
  const fileLinks = useMarkdownFileLinks({ projectId, threadId: message.threadId, messageId: message.id });
  const onPreviewFile = projectId ? openMessageFile : undefined;
  const { blocks, previews, fileChanges } = messageParts(message);
  const changeCard = fileChanges.length ? (
    <FileChangesCard
      files={fileChanges}
      onOpen={
        onPreviewFile &&
        ((path) =>
          onPreviewFile(path, message.tools?.findLast((tool) => tool.path === path && !!tool.patch)?.patch))
      }
    />
  ) : null;
  const showActions = Boolean(message.content || message.entryId);

  return (
    <AgentMessage
      id={message.id}
      blocks={blocks}
      status={message.status}
      lifecycle={message.lifecycle}
      isLatest={isLatest}
      hasFollowingContent={hasFollowingContent}
      createdAt={message.createdAt}
      finishedAt={message.finishedAt}
      usage={message.usage}
      error={message.error}
      copied={copied}
      commandsDisabled={disabled || command.isPending}
      commandError={command.error ? errorMessage(command.error) : undefined}
      fileLinks={fileLinks}
      actions={{
        onCopy: showActions ? () => copy(message.content) : undefined,
        onReadAloud: showActions ? () => speakText(message.content) : undefined,
        onRetry: message.entryId ? () => command.mutate({}) : undefined,
        onFork: message.entryId ? () => command.mutate({ fork: true }) : undefined,
        onPreviewFile,
      }}
      afterContent={
        previews.length || changeCard ? (
          <>
            {previews.map(({ url, title }) => (
              <WebsitePreviewCard
                key={url}
                title={title}
                subtitle={url}
                onOpen={() => openTab("browser", { url, threadId: message.threadId })}
              />
            ))}
            {changeCard}
          </>
        ) : undefined
      }
    />
  );
}
