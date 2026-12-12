import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import type { Thread } from "@pi-desktop/protocol";
import { FolderIcon } from "@/components/icons";
import { ArchivedChatRow } from "./archived-chat-row";
import type { ArchivedGroup as Group } from "./use-archived-groups";

export function ArchivedGroup({ group, onDelete }: { group: Group; onDelete: (thread: Thread) => void }) {
  const { t } = useLingui();
  const count = group.threads.length;
  return (
    <section aria-label={group.name} className="pt-4">
      <header className="flex items-center justify-between gap-2 border-b border-subtle py-2 text-sm">
        <span className="flex min-w-0 items-center gap-2 font-medium text-default">
          <FolderIcon className="shrink-0" />
          <span className="truncate">{group.name}</span>
        </span>
        <span className="shrink-0 text-secondary">{t`${plural(count, { one: "# chat", other: "# chats" })}`}</span>
      </header>
      {group.threads.map((thread) => (
        <ArchivedChatRow key={thread.id} thread={thread} onDelete={onDelete} />
      ))}
    </section>
  );
}
