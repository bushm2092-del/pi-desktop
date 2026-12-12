import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useMutation } from "@tanstack/react-query";
import { List } from "lucide-react";
import type { ExportFormat } from "@pi-desktop/protocol";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { ShareIcon } from "@pi-desktop/ui/components/icons";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@pi-desktop/ui/components/menu";
import { Popover, PopoverContent, PopoverTrigger } from "@pi-desktop/ui/components/popover";
import { toast } from "@pi-desktop/ui/components/toast";
import { SessionStats } from "./conversation-usage";
import { exportFormats, useExportThread } from "./export-thread";
import { useMessages } from "./messages";

export function ConversationDetails({ threadId }: { threadId: string }) {
  const { t } = useLingui();
  const { data: messages } = useMessages(threadId, false);
  const exportThread = useExportThread();
  const save = useMutation({
    mutationFn: (format: ExportFormat) => exportThread(threadId, format),
    onError: (error) => toast.error(errorMessage(error)),
  });
  if (!messages?.messages.length) return null;

  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <IconButton
            radius="full"
            iconSize="sm"
            aria-label={t`Export chat`}
            title={t`Export chat`}
            disabled={save.isPending}
          >
            <ShareIcon />
          </IconButton>
        </MenuTrigger>
        <MenuContent align="end">
          {(Object.keys(exportFormats) as ExportFormat[]).map((format) => (
            <MenuItem key={format} onSelect={() => save.mutate(format)}>
              {t`Export`} {exportFormats[format]}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
      <Popover>
        <PopoverTrigger asChild>
          <IconButton radius="full" iconSize="sm" aria-label={t`Chat statistics`} title={t`Chat statistics`}>
            <List strokeWidth={1.5} aria-hidden="true" />
          </IconButton>
        </PopoverTrigger>
        <PopoverContent align="end" aria-label={t`Chat statistics`} className="gap-2 p-3 text-sm">
          <div className="border-b border-default pb-2 font-medium">{t`Chat statistics`}</div>
          <SessionStats threadId={threadId} />
        </PopoverContent>
      </Popover>
    </>
  );
}
