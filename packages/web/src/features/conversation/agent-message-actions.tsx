import { useLingui } from "@lingui/react/macro";
import type { MessageUsage } from "@pi-desktop/protocol";
import { CopiedIcon, CopyIcon, SpeakerIcon } from "@pi-desktop/ui/components/icons";
import { MessageActionButton, MessageActions } from "@pi-desktop/ui/components/message-actions";
import { Tooltip } from "@pi-desktop/ui/components/tooltip";
import { Database } from "lucide-react";
import { MessageCommandError, MessageCommandMenu, type MessageMenuItem } from "./message-command-menu";
import { UsageDetails } from "./usage-details";

export interface AgentMessageActions {
  onCopy?: () => void | Promise<void>;
  onReadAloud?: () => void;
  onRetry?: () => void;
  onFork?: () => void;
  onPreviewFile?: (path: string, patch?: string) => void;
  menuItems?: readonly MessageMenuItem[];
}

interface AgentMessageActionBarProps {
  actions: AgentMessageActions;
  isLatest?: boolean;
  copied?: boolean;
  commandsDisabled?: boolean;
  commandError?: string;
  time: string;
  usage?: MessageUsage;
}

export function AgentMessageActionBar({
  actions,
  isLatest,
  copied,
  commandsDisabled,
  commandError,
  time,
  usage,
}: AgentMessageActionBarProps) {
  const { t } = useLingui();
  const { onCopy, onReadAloud, onRetry, onFork, menuItems } = actions;
  const hasActions = onCopy || onReadAloud || onRetry || onFork || menuItems?.length;

  return (
    <>
      {hasActions || usage ? (
        <MessageActions time={time} isLatest={isLatest}>
          {onCopy ? (
            <MessageActionButton aria-label={copied ? t`Copied` : t`Copy`} onClick={onCopy}>
              {copied ? <CopiedIcon /> : <CopyIcon />}
            </MessageActionButton>
          ) : null}
          {onReadAloud ? (
            <MessageActionButton aria-label={t`Read aloud`} onClick={onReadAloud}>
              <SpeakerIcon />
            </MessageActionButton>
          ) : null}
          {usage ? (
            <Tooltip content={<UsageDetails {...usage} />} side="top" align="start">
              <MessageActionButton
                aria-label={t`Usage`}
                className="[--button-icon-size:calc(var(--control-icon-size-sm)_-_1px)]"
              >
                <Database strokeWidth={1.5} aria-hidden="true" />
              </MessageActionButton>
            </Tooltip>
          ) : null}
          <MessageCommandMenu
            actionBar
            disabled={commandsDisabled}
            onRetry={onRetry}
            onFork={onFork}
            items={menuItems}
          />
        </MessageActions>
      ) : null}
      <MessageCommandError error={commandError} />
    </>
  );
}
