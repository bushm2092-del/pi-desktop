import { useLingui } from "@lingui/react/macro";
import { ConversationQuoteIcon } from "@pi-desktop/ui/components/icons";
import { useDragReorder, type DropPosition } from "@pi-desktop/ui/lib/use-drag-reorder";
import { cn } from "@pi-desktop/ui/lib/utils";
import { FileDiff } from "lucide-react";
import { useState } from "react";
import { FileTypeIcon } from "../files/dsh/FileTypeIcon";
import { BrowserIcon, CloseIcon, FilesIcon, PlusIcon, TerminalIcon } from "../icons";
import type { PanelTab } from "../store";

interface TabItemProps {
  id: string;
  panelId: string;
  tab: PanelTab;
  active: boolean;
  busy?: boolean;
  onSelect: () => void;
  onClose?: () => void;
  /** 传入后标签可以拖动排序。 */
  onReorder?: (sourceId: string, destinationId: string, position: DropPosition) => void;
}

function BrowserFavicon({ src }: { src: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) return <BrowserIcon />;
  return (
    <img
      alt=""
      src={src}
      referrerPolicy="no-referrer"
      className="size-full object-contain"
      onError={() => setFailed(src)}
    />
  );
}

function TabIcon({ tab }: { tab: PanelTab }) {
  switch (tab.kind) {
    case "side-chat":
      return <ConversationQuoteIcon />;
    case "launcher":
      return <PlusIcon />;
    case "terminal":
      return <TerminalIcon />;
    case "file":
      return <FileTypeIcon path={tab.path} size={16} />;
    case "files":
      return <FilesIcon />;
    case "changes":
      return <FileDiff size={16} strokeWidth={1.5} aria-hidden="true" />;
    case "browser":
      return <BrowserFavicon src={tab.favicon} />;
  }
}

export function TabItem({ id, panelId, tab, active, busy, onSelect, onClose, onReorder }: TabItemProps) {
  const { t } = useLingui();
  const titles: Partial<Record<PanelTab["kind"], string>> = {
    files: t`Files`, browser: t`Browser`, changes: t`Changes`, "side-chat": t`Side chat`,
  };
  const drag = useDragReorder({
    type: "panel-tab",
    id: tab.id,
    axis: "x",
    disabled: !onReorder,
    onReorder: (sourceId, destinationId, position) => onReorder?.(sourceId, destinationId, position),
  });
  const title = tab.title || titles[tab.kind] || t`New tab`;
  return (
    <div
      {...drag}
      className={cn(drag.className, "right-panel-tab-item")}
      data-app-shell-tab-controller="right"
      data-tab-id={tab.id}
    >
      <div className="right-panel-tab-slot">
        <div className="right-panel-tab" data-tab-id={tab.id} data-active={active}>
          <span aria-hidden="true" className="right-panel-tab-background" />
          <button
            type="button"
            role="tab"
            id={id}
            aria-controls={panelId}
            aria-selected={active}
            aria-busy={busy || undefined}
            aria-label={title}
            aria-keyshortcuts={onClose ? "Delete" : undefined}
            tabIndex={active ? 0 : -1}
            onClick={onSelect}
            onAuxClick={(event) => {
              if (event.button === 1) onClose?.();
            }}
            className="right-panel-tab-button no-drag"
          >
            <span className="right-panel-tab-content">
              <span aria-hidden="true" className="right-panel-tab-icon">
                <span>
                  <TabIcon tab={tab} />
                </span>
              </span>
              <span className="right-panel-tab-title">
                <span dir="auto">{title}</span>
              </span>
              {busy && (
                <span title={t`Agent is using this tab`} className="size-1.5 shrink-0 animate-pulse rounded-full bg-(--color-text-info) motion-reduce:animate-none" />
              )}
              {tab.kind === "file" && tab.dirty && (
                <span title={t`Unsaved changes`} className="size-1.5 shrink-0 rounded-full bg-current" />
              )}
            </span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={t`Close tab: ${title}`}
            data-app-shell-tab-close-button="true"
            disabled={!onClose}
            onClick={onClose}
            className="right-panel-tab-close no-drag focus:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <CloseIcon />
          </button>
        </div>
      </div>
      <div aria-hidden="true" className="right-panel-tab-divider" />
    </div>
  );
}
