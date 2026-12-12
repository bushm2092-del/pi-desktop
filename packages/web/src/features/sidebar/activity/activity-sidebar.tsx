import { useLingui } from "@lingui/react/macro";
import type { Project } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { useMemo, type ReactNode } from "react";
import { errorMessage } from "@/i18n/error-message";
import type { ListedThread } from "../../threads/queries";
import { ShowMoreRow } from "../show-more-row";
import { ActivityOptions } from "./activity-options";
import { ActivityThreadRow } from "./activity-thread-row";
import { groupActivity, shiftDay } from "./groups";
import { useSidebarActivity } from "./store";
import { useLocalDay } from "./use-local-day";

function ActivityGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-3 first:mt-0">
      <h3 className="px-row-x pb-1 text-xs font-medium text-tertiary">{title}</h3>
      <div role="list" className="flex flex-col gap-nav-row-gap">
        {children}
      </div>
    </section>
  );
}

export function ActivitySidebar({
  threads,
  projects,
  limit,
  onLoadMore,
  pending,
  error,
  retry,
}: {
  threads: ListedThread[];
  projects: Project[];
  limit: number;
  onLoadMore: () => void;
  pending: boolean;
  error: Error | null;
  retry: () => void;
}) {
  const { t, i18n } = useLingui();
  const showPriority = useSidebarActivity((state) => state.showPriority);
  const showPinned = useSidebarActivity((state) => state.showPinned);
  const today = useLocalDay();
  const yesterday = shiftDay(today, -1);
  const { priority, days, hasMore } = useMemo(
    () => groupActivity(threads, { showPriority, showPinned, limit }),
    [threads, showPriority, showPinned, limit],
  );
  const projectNames = useMemo(() => new Map(projects.map(({ id, name }) => [id, name])), [projects]);
  const formatDate = new Intl.DateTimeFormat(i18n.locale, { dateStyle: "medium" });
  const row = (thread: ListedThread) => (
    <ActivityThreadRow
      key={thread.id}
      thread={thread}
      projectName={projectNames.get(thread.projectId ?? "")}
    />
  );

  return (
    <div className="px-row-x">
      <div className="mb-1 flex min-h-(--height-token-row) items-center justify-between gap-1 px-row-x">
        <h2 className="text-sm font-medium text-tertiary">{t`Chat activity`}</h2>
        <ActivityOptions hasUnread={threads.some((thread) => thread.unreadVersion !== undefined)} />
      </div>
      {error ? (
        <div className="px-row-x text-sm text-tertiary">
          <p role="alert">{errorMessage(error)}</p>
          <Button size="xs" onClick={retry}>{t`Retry`}</Button>
        </div>
      ) : pending ? (
        <p role="status" className="px-row-x text-sm text-tertiary">{t`Loading chats…`}</p>
      ) : threads.length === 0 ? (
        <p className="px-row-x text-sm text-tertiary">{t`No chats yet`}</p>
      ) : null}
      {priority.length > 0 ? <ActivityGroup title={t`Priorities`}>{priority.map(row)}</ActivityGroup> : null}
      {[...days].map(([day, items]) => (
        <ActivityGroup
          key={day}
          title={day === today ? t`Today` : day === yesterday ? t`Yesterday` : formatDate.format(day)}
        >
          {items.map(row)}
        </ActivityGroup>
      ))}
      {hasMore ? (
        <div role="list">
          <ShowMoreRow onClick={onLoadMore} />
        </div>
      ) : null}
    </div>
  );
}
