import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { CommandMenu, type CommandMenuGroup } from "@pi-desktop/ui/components/command-menu";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@pi-desktop/ui/components/dialog";
import { Select } from "@pi-desktop/ui/components/select";
import { useRpc } from "../rpc/rpc-provider";
import { toast } from "@pi-desktop/ui/components/toast";
import { useProjects } from "../projects/queries";
import { useWorkspaceStore } from "../workspace/store";
import { useThreads, type ListedThread } from "./queries";
import { SearchChatIcon, SearchFolderIcon, SearchNewChatIcon } from "./search-icons";
import { UnarchiveThreadButton } from "./unarchive-thread-button";
import { Calendar } from "lucide-react";
import { FolderIcon } from "@/components/icons";

const MAX_RESULTS = 30;

function SearchPanel({ onClose }: { onClose: () => void }) {
  const { t } = useLingui();
  const tabs = [
    { id: "all", label: t`All` },
    { id: "actions", label: t`Actions` },
    { id: "chats", label: t`Chats` },
    { id: "archived", label: t`Archived` },
  ];
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const [project, setProject] = useState("all");
  const [period, setPeriod] = useState("all");
  const deferred = useDeferredValue(query.trim().toLowerCase());
  const { data: threads = [], isPending, error } = useThreads();
  const { data: projects = [] } = useProjects();
  const rpc = useRpc();
  const resumeFrom = useWorkspaceStore(state => state.resumeFrom);
  const startNewChat = useWorkspaceStore((state) => state.startNewChat);
  const openThread = useWorkspaceStore((state) => state.openThread);
  const set = useWorkspaceStore((state) => state.set);
  const searchInput = useRef<HTMLInputElement>(null);

  const newChatLabel = t`New chat`;
  const openFolderLabel = t`Open folder`;
  const actionsHeading = t`Quick actions`;
  const chatsHeading = t`Chats`;
  const archivedHeading = t`Archived`;
  const groups = useMemo<CommandMenuGroup[]>(() => {
    const projectName = new Map(projects.map((project) => [project.id, project.name]));
    const since = period === "all" ? 0 : Date.now() - Number(period) * 86_400_000;
    const matchThreads = (archived: boolean) =>
      threads
        .filter((thread) => thread.archived === archived && thread.title.toLowerCase().includes(deferred)
          && thread.updatedAt >= since && (project === "all" || project === (thread.projectId ?? "personal")))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, MAX_RESULTS);

    const actions = [
      {
        id: "new-chat",
        label: newChatLabel,
        icon: <SearchNewChatIcon />,
        shortcut: "⌘N",
        onSelect: () => {
          startNewChat();
          onClose();
        },
      },
      {
        id: "open-folder",
        label: openFolderLabel,
        icon: <SearchFolderIcon />,
        shortcut: "⌘O",
        onSelect: () => {
          set({ createProjectOpen: true });
          onClose();
        },
      },
    ].filter((item) => item.label.toLowerCase().includes(deferred));

    const chatResult = (thread: ListedThread) => ({
      id: `chat-${thread.id}`,
      label: thread.title,
      icon: <SearchChatIcon />,
      detail: thread.projectId ? projectName.get(thread.projectId) : undefined,
      onSelect: () => {
        onClose();
        if (resumeFrom && thread.id !== resumeFrom && !thread.archived) {
          void rpc.request("threads.replace", {threadId:resumeFrom, targetId:thread.id})
            .catch(error => toast.error(errorMessage(error)));
        } else openThread(thread.id);
      },
    });
    const chats = matchThreads(false).map(chatResult);
    const archived = matchThreads(true).map((thread) => ({
      ...chatResult(thread),
      action: (
        <UnarchiveThreadButton
          thread={thread}
          className="h-6 px-2"
          onRestored={() => searchInput.current?.focus()}
        />
      ),
    }));

    const all: CommandMenuGroup[] = [
      { id: "actions", heading: actionsHeading, items: actions },
      { id: "chats", heading: chatsHeading, items: chats },
      { id: "archived", heading: archivedHeading, items: archived },
    ];
    const visible = tab === "all"
      ? project === "all" && period === "all" ? ["actions", "chats", "archived"] : ["chats", "archived"]
      : [tab];
    return all.filter((group) => visible.includes(group.id) && group.items.length);
  }, [rpc, resumeFrom, threads, projects, deferred, tab, project, period, startNewChat, openThread, set, onClose, newChatLabel, openFolderLabel, actionsHeading, chatsHeading, archivedHeading]);

  return (
    <>
      <DialogTitle className="sr-only">{t`Search`}</DialogTitle>
      <DialogDescription className="sr-only">{t`Search chats and actions`}</DialogDescription>
      {tab !== "actions" ? <div className="flex flex-wrap gap-2 px-2 py-1">
        <Select size="sm" aria-label={t`Project`} className="w-auto" icon={<FolderIcon />} value={project} onValueChange={setProject}
          options={[{ value: "all", label: t`All projects` }, { value: "personal", label: t`Without a project` }, ...projects.map(({ id, name }) => ({ value: id, label: name }))]} />
        <Select size="sm" aria-label={t`Last updated`} className="w-auto" icon={<Calendar size={14} />} value={period} onValueChange={setPeriod}
          options={[{ value: "all", label: t`Any time` }, { value: "7", label: t`Last 7 days` }, { value: "30", label: t`Last 30 days` }]} />
      </div> : null}
      <CommandMenu
        inputRef={searchInput}
        label={t`Search`}
        placeholder={t`Search Pi`}
        query={query}
        onQueryChange={setQuery}
        groups={groups}
        tabs={tabs}
        tab={tab}
        onTabChange={setTab}
        emptyText={
          error
            ? errorMessage(error)
            : isPending
              ? t`Loading chats…`
              : tab === "archived" && !deferred
                ? t`No archived chats`
                : t`No matching results`
        }
      />
    </>
  );
}

export function SearchDialog() {
  const open = useWorkspaceStore((state) => state.searchOpen);
  const set = useWorkspaceStore((state) => state.set);
  return (
    <Dialog open={open} onOpenChange={(next) => set({ searchOpen: next, resumeFrom: undefined })}>
      <DialogContent
        aria-describedby={undefined}
        className="top-[max(16px,calc((100dvh-504px)/2))] w-[min(768px,92vw)] translate-y-0 rounded-2xl bg-(--color-surface)/65 p-1 shadow-2xl ring-[0.5px] ring-(--color-border) backdrop-blur-xl"
      >
        {open ? <SearchPanel onClose={() => set({ searchOpen: false, resumeFrom: undefined })} /> : null}
      </DialogContent>
    </Dialog>
  );
}
