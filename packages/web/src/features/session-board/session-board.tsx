import { useState } from "react";
import { useLingui } from "@lingui/react/macro";
import type { BoardColumn, TaskDefaults } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { Input } from "@pi-desktop/ui/components/input";
import { SearchIcon } from "@pi-desktop/ui/components/icons";
import { Select } from "@pi-desktop/ui/components/select";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Spinner } from "@pi-desktop/ui/components/spinner";
import { Plus } from "lucide-react";
import { errorMessage } from "@/i18n/error-message";
import { usePreferences, useUpdatePreferences } from "../settings/preferences";
import { useThreads } from "../threads/queries";
import { useProjects } from "../projects/queries";
import { MainSurface } from "../shell/main-surface";
import { BoardLane } from "./board-lane";
import { columns } from "./columns";
import { NewTaskDialog } from "./new-task-dialog";
import { useBoardScroll, useBoardView } from "./board-view";

export function SessionBoard() {
  return <MainSurface fixedBody body={<BoardContent />} composer={null} />;
}

function BoardContent() {
  const { t } = useLingui();
  const threads = useThreads();
  const projects = useProjects();
  const project = useBoardView((state) => state.project);
  const query = useBoardView((state) => state.query);
  const preferences = usePreferences();
  const update = useUpdatePreferences();
  const [creating, setCreating] = useState<TaskDefaults>();
  const error = threads.error ?? projects.error;
  if (error) return <Alert variant="danger">{errorMessage(error)}</Alert>;
  if (!threads.data || !projects.data) return <Spinner label={t`Loading…`} />;
  const names = new Map(projects.data.map((p) => [p.id, p.name]));
  const filter = project === "none" || names.has(project) ? project : "all";
  const defaults = preferences.data?.taskDefaults;
  function create(column?: BoardColumn) {
    const selected = filter === "all" ? defaults?.projectId : filter;
    setCreating({
      projectId: selected && names.has(selected) ? selected : null,
      column: column ?? defaults?.column ?? "todo",
      review: defaults?.review ?? { mode: "manual" },
    });
  }
  const needle = query.trim().toLocaleLowerCase();
  const tasks = threads.data
    .filter(
      (thread) =>
        thread.board &&
        !thread.archived &&
        (filter === "all" || (thread.projectId ?? "none") === filter) &&
        [thread.title, thread.preview].some((value) => value?.toLocaleLowerCase().includes(needle)),
    )
    .sort((a, b) => a.board!.position - b.board!.position);
  return (
    <div className="@container flex min-h-0 flex-1 flex-col gap-3 p-4 pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          className="w-auto max-w-48 @max-sm:max-w-40"
          aria-label={t`Filter by project`}
          value={filter}
          onValueChange={(project) => useBoardView.setState({ project })}
          options={[
            { value: "all", label: t`All projects` },
            { value: "none", label: t`Without a project` },
            ...projects.data.map((p) => ({ value: p.id, label: p.name })),
          ]}
        />
        <Input
          type="search"
          containerClassName="min-w-32 max-w-72 flex-1 @max-sm:order-last @max-sm:basis-full @max-sm:max-w-none"
          startSlot={<SearchIcon />}
          aria-label={t`Search tasks`}
          placeholder={t`Search tasks`}
          value={query}
          onChange={(e) => useBoardView.setState({ query: e.target.value })}
        />
        <Button variant="solid" color="primary" className="ms-auto" onClick={() => create()}>
          <Plus size={16} />
          {t`New task`}
        </Button>
      </div>
      {!tasks.length && (
        <p className="text-sm text-secondary">
          {needle || filter !== "all"
            ? t`No matching tasks`
            : t`Create a task or add an existing chat from its menu.`}
        </p>
      )}
      <Lanes>
        {columns.map((column) => (
          <BoardLane
            key={column}
            column={column}
            names={names}
            threads={tasks.filter((item) => item.board?.column === column)}
            create={() => create(column)}
          />
        ))}
      </Lanes>
      {creating && (
        <NewTaskDialog
          initial={creating}
          remember={(taskDefaults) => update.mutate({ taskDefaults })}
          projects={projects.data}
          onClose={() => setCreating(undefined)}
          onCreated={(id, col) => {
            useBoardView.setState({ query: "", project: filter === "all" ? filter : (id ?? "none") });
            setCreating(undefined);
            requestAnimationFrame(() =>
              document
                .querySelector(`[data-board-column="${col}"] [data-add-task]`)
                ?.scrollIntoView({ block: "nearest", inline: "nearest" }),
            );
          }}
        />
      )}
    </div>
  );
}
function Lanes({ children }: { children: React.ReactNode }) {
  const scroll = useBoardScroll("board", true);
  return (
    <div ref={scroll} className="flex min-h-0 flex-1 gap-3 overflow-x-auto pb-1">
      {children}
    </div>
  );
}
