import type { PromptMention } from "@pi-desktop/protocol";
import { SkillIcon } from "@pi-desktop/ui/components/icons";
import { FileEntryIcon } from "@/features/right-panel/files/file-entry-icon";
import styles from "./chat-reference.module.css";

type ReferenceKind = "skill" | "file" | "folder";

export function skillLabel(command: string) {
  if (!command.startsWith("skill:")) return;
  return command
    .slice("skill:".length)
    .split(/[-_]+/u)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const windowsAbsolutePath = /^(?:[a-z]:\\|\\\\)/iu;

export function fileReference(path: string) {
  const directory = path.endsWith("/");
  const entryPath = directory ? path.slice(0, -1) : path;
  const normalized = windowsAbsolutePath.test(entryPath) ? entryPath.replaceAll("\\", "/") : entryPath;
  const label = normalized.slice(normalized.lastIndexOf("/") + 1);
  return { kind: directory ? "folder" : "file", label, title: path } as const;
}

export function referenceAppearance({ kind, target }: PromptMention) {
  return kind === "file"
    ? fileReference(target)
    : {
        kind: "skill" as const,
        label: skillLabel(`skill:${target}`) || target,
        title: `/skill:${target}`,
      };
}

export function ChatReference({ kind, label, title }: { kind: ReferenceKind; label: string; title: string }) {
  return (
    <span className={styles.reference} data-reference-kind={kind} title={title}>
      {kind === "skill" ? <SkillIcon /> : <FileEntryIcon name={label} directory={kind === "folder"} />}
      <span>{label}</span>
    </span>
  );
}
