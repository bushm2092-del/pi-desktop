import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useState } from "react";
import type { Thread } from "@pi-desktop/protocol";
import { Alert } from "@pi-desktop/ui/components/alert";
import { SearchInput } from "@pi-desktop/ui/components/search-input";
import { Select } from "@pi-desktop/ui/components/select";
import { ArchivedGroup } from "./archived-group";
import { FolderIcon } from "@/components/icons";
import { FilterLinesIcon } from "./archived-icons";
import { DeleteChatDialog } from "./delete-chat-dialog";
import { NO_PROJECT, useArchivedGroups } from "./use-archived-groups";

export function ArchivedChatsPanel() {
  const { t } = useLingui();
  const kindOptions = [
    { value: "all", label: t`All chats` },
    { value: "pinned", label: t`Pinned chats` },
  ];
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [project, setProject] = useState("all");
  const [deleting, setDeleting] = useState<Thread | null>(null);
  const { groups, projects, isLoading, error } = useArchivedGroups({ query, kind, project });
  const projectOptions = [
    { value: "all", label: t`All projects` },
    { value: NO_PROJECT, label: t`Without a project` },
    ...projects.map(({ id, name }) => ({ value: id, label: name })),
  ];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput
          label={t`Search archived chats`}
          placeholder={t`Search archived chats`}
          className="min-w-0 flex-[1_1_15rem]"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Select
          aria-label={t`Chat type`}
          className="w-auto"
          icon={<FilterLinesIcon />}
          value={kind}
          options={kindOptions}
          onValueChange={setKind}
        />
        <Select
          aria-label={t`Project`}
          className="w-auto"
          icon={<FolderIcon />}
          value={project}
          options={projectOptions}
          onValueChange={setProject}
        />
      </div>
      {error ? (
        <Alert variant="danger">
          {errorMessage(error)}
        </Alert>
      ) : null}
      {groups.map((group) => (
        <ArchivedGroup key={group.key} group={group} onDelete={setDeleting} />
      ))}
      {!groups.length && !isLoading ? (
        <p role="status" className="py-16 text-center text-sm text-tertiary">
          {t`No archived chats`}
        </p>
      ) : null}
      <DeleteChatDialog thread={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}
