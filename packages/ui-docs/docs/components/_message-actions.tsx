import { CopyIcon, MoreIcon, SpeakerIcon } from "@pi-desktop/ui/components/icons";
import { MessageActionButton, MessageActions } from "@pi-desktop/ui/components/message-actions";
import { Example } from "@ui-docs/example";

export default function MessageActionsExample() {
  return (
    <Example>
      <div className="group/assistant">
        <MessageActions time="21:54" isLatest>
          <MessageActionButton aria-label="复制">
            <CopyIcon />
          </MessageActionButton>
          <MessageActionButton aria-label="朗读">
            <SpeakerIcon />
          </MessageActionButton>
          <MessageActionButton aria-label="更多操作">
            <MoreIcon />
          </MessageActionButton>
        </MessageActions>
      </div>
    </Example>
  );
}
