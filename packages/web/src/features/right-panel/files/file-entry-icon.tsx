import { FolderExpandedIcon, FolderIcon } from "../../../components/icons";
import { FileTypeIcon } from "./dsh/FileTypeIcon";

export function FileEntryIcon({
  name,
  directory,
  expanded,
}: {
  name: string;
  directory: boolean;
  expanded?: boolean;
}) {
  if (!directory) return <FileTypeIcon path={name} size={16} className="size-(--control-icon-size-sm) shrink-0" />;

  const Icon = expanded ? FolderExpandedIcon : FolderIcon;
  return (
    <Icon className="size-4 shrink-0 text-[color:color-mix(in_oklab,var(--color-text-emphasis)_80%,transparent)]" />
  );
}
