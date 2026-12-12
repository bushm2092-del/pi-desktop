import { useLingui } from "@lingui/react/macro";
import { DiffStat } from "@pi-desktop/ui/components/diff-stat";
import { DiffView } from "@pi-desktop/ui/components/diff-view";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { FileText } from "lucide-react";
import { parsePatch } from "../../conversation/patch";
import { FileEntryIcon } from "../files/file-entry-icon";
import type { ChangedFile } from "./change-files";
import css from "./changes-panel.module.css";

export function ChangeRow({
  id,
  file,
  expanded,
  onToggle,
  onOpen,
}: {
  id: string;
  file: ChangedFile;
  expanded: boolean;
  onToggle(): void;
  onOpen(): void;
}) {
  const { t } = useLingui();
  const slash = file.label.lastIndexOf("/");
  const directory = file.label.slice(0, slash + 1);
  const name = file.label.slice(slash + 1);
  const detailsId = `${id}-details`;
  const patches = expanded
    ? file.patches
        .map(({ key, patch }) => ({ key, lines: parsePatch(patch) }))
        .filter(({ lines }) => lines.length > 0)
    : [];

  return (
    <li id={id} className={css.change}>
      <div className={css.row}>
        <button
          type="button"
          className={css.rowButton}
          aria-expanded={expanded}
          aria-controls={detailsId}
          onClick={onToggle}
          title={file.label}
        >
          <FileEntryIcon name={name} directory={false} />
          <span className={css.path} dir="ltr">
            <span className={css.directory}>{directory}</span>
            <span className={css.name}>{name}</span>
          </span>
          <DiffStat added={file.added} removed={file.removed} />
        </button>
        <IconButton
          size="xs"
          variant="transparent"
          aria-label={t`Open file: ${name}`}
          title={t`Open file: ${name}`}
          onClick={onOpen}
        >
          <FileText size={15} strokeWidth={1.5} aria-hidden="true" />
        </IconButton>
      </div>
      <div id={detailsId} hidden={!expanded}>
        {expanded &&
          (patches.length ? (
            patches.map(({ key, lines }) => (
              <DiffView
                key={key}
                fileName={name}
                lines={lines}
                showHeader={patches.length > 1}
                className="rounded-none border-x-0 border-b-0"
              />
            ))
          ) : (
            <p className={css.notice}>{t`No line-by-line diff was recorded for this file.`}</p>
          ))}
      </div>
    </li>
  );
}
