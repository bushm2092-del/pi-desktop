import { useLingui } from "@lingui/react/macro";
import type { Thread } from "@pi-desktop/protocol";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@pi-desktop/ui/components/context-menu";
import { CopyIcon, SessionTreeIcon } from "@pi-desktop/ui/components/icons";
import { useCopyToClipboard } from "@pi-desktop/ui/lib/use-copy-to-clipboard";
import { useState, type ReactElement, type RefObject } from "react";
import { SelectionActions } from "./selection-actions";
import { readConversationSelection, useConversationSelection, type ConversationSelection } from "./selection";
import { useSideChat } from "./use-side-chat";

export function ConversationActions({
  thread,
  panelOwner,
  viewport,
  children,
}: {
  thread?: Thread;
  panelOwner?: string;
  viewport: RefObject<HTMLDivElement | null>;
  children: ReactElement;
}) {
  const { t } = useLingui();
  const { copy } = useCopyToClipboard();
  const sideChat = useSideChat(thread, panelOwner);
  const selection = useConversationSelection(viewport);
  const [contextSelection, setContextSelection] = useState<ConversationSelection | null>(null);
  const [contextOpen, setContextOpen] = useState(false);

  return (
    <>
      <ContextMenu modal={false} onOpenChange={setContextOpen}>
        <ContextMenuTrigger
          asChild
          disabled={!sideChat.allowed}
          onContextMenuCapture={() => setContextSelection(readConversationSelection(viewport.current))}
        >
          {children}
        </ContextMenuTrigger>
        <ContextMenuContent>
          {contextSelection && (
            <>
              <ContextMenuItem icon={<CopyIcon />} onSelect={() => copy(contextSelection.text)}>{t`Copy`}</ContextMenuItem>
              <ContextMenuItem onSelect={() => sideChat.add(contextSelection)}>{t`Add to conversation`}</ContextMenuItem>
            </>
          )}
          <ContextMenuItem icon={<SessionTreeIcon />} disabled={sideChat.pending} onSelect={() => sideChat.create(contextSelection ?? undefined)}>
            {contextSelection ? t`Ask in side chat` : t`New side chat`}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      {sideChat.allowed && selection && !contextOpen && !sideChat.pending && (
        <SelectionActions selection={selection} onAdd={() => sideChat.add(selection)} onAsk={() => sideChat.create(selection)} />
      )}
    </>
  );
}
