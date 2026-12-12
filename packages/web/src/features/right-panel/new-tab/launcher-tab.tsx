import { useLingui } from "@lingui/react/macro";
import { useEffect, useRef, useState } from "react";
import { ProjectFilePicker } from "../../files/project-file-picker";
import { splitProjectFileSearch, useProjectFiles } from "../../files/project-file-search";
import { useWorkspaceStore } from "../../workspace/store";
import { toast } from "@pi-desktop/ui/components/toast";
import { errorMessage } from "@/i18n/error-message";
import { useCreateThread, useThreads } from "../../threads/queries";
import { normalizeAddress } from "../browser/address";
import { useRightPanelStore } from "../store";
import { useTerminalProjectId } from "../use-terminal-project";
import { Launcher } from "./launcher";
import { LauncherSearch, type FileMatch } from "./launcher-search";

export function LauncherTab({ id }: { id: string }) {
  const projectId = useTerminalProjectId();
  const threadId = useWorkspaceStore((state) => state.activeThreadId) ?? undefined;
  const { data: threads } = useThreads();
  return (
    <ProjectLauncher
      key={JSON.stringify([projectId, threadId])}
      id={id}
      projectId={projectId}
      threadId={threadId}
      filesAvailable={Boolean(projectId || (threadId && threads?.some((thread) => thread.id === threadId)))}
    />
  );
}

function ProjectLauncher({
  id,
  projectId,
  threadId,
  filesAvailable,
}: {
  id: string;
  projectId: string | null;
  threadId?: string;
  filesAvailable: boolean;
}) {
  const { t } = useLingui();
  const createChat = useCreateThread();
  const [pickerSearch, setPickerSearch] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [invalid, setInvalid] = useState(false);
  const searchRequest = useRef(0);
  const { openTab, openFile, openFiles, openChanges } = useRightPanelStore.getState();
  const value = search.trim();
  const explicitUrl = /^[a-z][a-z0-9+.-]*:\/\//i.test(value);
  const url = normalizeAddress(value);
  const { trail, filter } = splitProjectFileSearch(value);
  const entries = useProjectFiles(
    filesAvailable && !explicitUrl ? { projectId, threadId } : undefined,
    trail.at(-1) ?? "",
  );
  const query = filter.toLocaleLowerCase();
  const matches =
    value && !explicitUrl
      ? (entries.data?.filter((entry) => entry.name.toLocaleLowerCase().includes(query)).slice(0, 8) ?? [])
      : [];

  useEffect(
    () => () => {
      searchRequest.current += 1;
    },
    [],
  );

  function changeSearch(next: string) {
    searchRequest.current += 1;
    setSearch(next);
    setInvalid(false);
  }

  function pickFile(path: string) {
    if (!filesAvailable) return;
    setPickerSearch(null);
    openFile({ projectId, threadId, path }, id);
  }

  function pickMatch(entry: FileMatch) {
    if (entry.directory) changeSearch(`${entry.path}/`);
    else {
      searchRequest.current += 1;
      pickFile(entry.path);
    }
  }

  async function submitSearch() {
    if (!value) return;
    const request = ++searchRequest.current;
    let files = entries.data;
    if (url && filesAvailable && !explicitUrl && !files && entries.isFetching) {
      // A bare host and a dotted filename may be identical. Finish the file lookup before choosing.
      files = (await entries.refetch({ cancelRefetch: false })).data;
      if (request !== searchRequest.current) return;
    }
    const exact = files?.find((entry) => entry.name.toLocaleLowerCase() === query);
    if (exact) pickMatch(exact);
    else if (url) openTab("browser", { url, threadId, fromTab: id });
    else if (filesAvailable && !explicitUrl) setPickerSearch(value);
    else setInvalid(true);
  }

  return (
    <>
      <Launcher
        filesAvailable={filesAvailable}
        search={
          <LauncherSearch
            filesAvailable={filesAvailable}
            value={search}
            matches={matches}
            invalid={invalid}
            onChange={changeSearch}
            onPick={pickMatch}
            onSubmit={submitSearch}
          />
        }
        chatPending={createChat.isPending}
        onChat={() => {
          searchRequest.current += 1;
          createChat.mutate(projectId, {
            onSuccess: (thread) => useRightPanelStore.getState().openSideChat(threadId ?? null, thread.id, id),
            onError: (error) => toast.error(errorMessage(error)),
          });
        }}
        onLaunch={(kind) => openTab(kind, { projectId, threadId, fromTab: id })}
        onBrowseFiles={() => {
          searchRequest.current += 1;
          openFiles({ projectId, threadId }, id);
        }}
        onReviewChanges={() => {
          searchRequest.current += 1;
          openChanges({ projectId, threadId }, id);
        }}
      />
      {filesAvailable && pickerSearch !== null ? (
        <ProjectFilePicker
          title={t`Open project file`}
          projectId={projectId}
          threadId={threadId}
          initialSearch={pickerSearch}
          onClose={() => setPickerSearch(null)}
          onPick={pickFile}
        />
      ) : null}
    </>
  );
}
