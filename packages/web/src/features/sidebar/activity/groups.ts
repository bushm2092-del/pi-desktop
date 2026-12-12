import type { ListedThread } from "../../threads/queries";

export const ACTIVITY_PAGE_SIZE = 48;

export function localDay(time: number) {
  const date = new Date(time);
  return date.setHours(0, 0, 0, 0);
}

export function shiftDay(time: number, days: number) {
  const date = new Date(time);
  return date.setDate(date.getDate() + days);
}

/** 优先事项的排序档位：完成未读 > 进行中 > 置顶。 */
function priorityRank(thread: ListedThread) {
  if (thread.unreadVersion && !thread.running) return 0;
  return thread.running ? 1 : 2;
}

export function groupActivity(
  threads: readonly ListedThread[],
  {
    showPriority,
    showPinned,
    limit,
  }: {
    showPriority: boolean;
    showPinned: boolean;
    limit: number;
  },
) {
  const ordered = threads.toSorted((a, b) => b.updatedAt - a.updatedAt);
  const priority: ListedThread[] = [];
  const recent: ListedThread[] = [];
  for (const thread of ordered) {
    const prioritized =
      showPriority &&
      (thread.running || thread.unreadVersion || (showPinned && thread.pinned));
    (prioritized ? priority : recent).push(thread);
  }

  const days = new Map<number, ListedThread[]>();
  for (const thread of recent.slice(0, Math.max(0, limit - priority.length))) {
    const key = localDay(thread.updatedAt);
    const group = days.get(key);
    if (group) group.push(thread);
    else days.set(key, [thread]);
  }
  priority.sort((a, b) => priorityRank(a) - priorityRank(b));
  return { priority: priority.slice(0, limit), days, hasMore: ordered.length > limit };
}
