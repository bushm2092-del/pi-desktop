import type { MethodResult } from "@pi-desktop/protocol";
import { useMemo, useState } from "react";
import css from "./dsh/FileTree.module.css";
import { FileRow, sortFileEntries } from "./file-tree";

type Entry = MethodResult<"files.list">[number];
type SearchEntry = MethodResult<"files.search">["entries"][number];

// Adapted from DSH search-tree.ts. Ancestors get rows even when only their descendants matched.
function buildSearchTree(root: string, entries: readonly SearchEntry[]) {
  const children = new Map<string, Map<string, Entry>>();
  for (const entry of entries) {
    const names = entry.relativePath.split("/");
    const prefixLength = entry.path.length - entry.relativePath.length;
    let parent = root;
    let length = prefixLength;
    for (const [index, name] of names.entries()) {
      length += name.length;
      const path = entry.path.slice(0, length);
      const directory = index < names.length - 1 || entry.directory;
      const level = children.get(parent) ?? new Map<string, Entry>();
      level.set(path, { path, name, directory });
      children.set(parent, level);
      parent = path;
      length += 1;
    }
  }
  return children;
}

export function SearchResultTree({
  root,
  entries,
  query,
  current,
  onOpen,
}: {
  root: string;
  entries: readonly SearchEntry[];
  query: string;
  current?: string;
  onOpen: (path: string) => void;
}) {
  const levels = useMemo(() => buildSearchTree(root, entries), [root, entries]);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());

  function toggle(path: string) {
    setCollapsed((previous) => {
      const next = new Set(previous);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function renderLevel(path: string) {
    const level = levels.get(path);
    if (!level?.size) return null;
    return (
      <ul className={css.level}>
        {sortFileEntries([...level.values()]).map((entry) => {
          const expanded = entry.directory && !collapsed.has(entry.path);
          return (
            <li key={entry.path} className={css.item}>
              <FileRow
                entry={entry}
                expanded={entry.directory ? expanded : undefined}
                current={current === entry.path}
                highlight={query}
                onClick={() => (entry.directory ? toggle(entry.path) : onOpen(entry.path))}
              />
              {expanded ? renderLevel(entry.path) : null}
            </li>
          );
        })}
      </ul>
    );
  }

  return renderLevel(root);
}
