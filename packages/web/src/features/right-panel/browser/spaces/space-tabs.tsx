import { desktopBrowser } from "@pi-desktop/browser";
import { Button } from "@pi-desktop/ui/components/button";
import { toast } from "@pi-desktop/ui/components/toast";
import { Plus } from "lucide-react";
import { useRightPanelStore } from "../../store";
import { useBrowserAgentStore } from "../browser-agent-store";

export function SpaceTabs({ threadId, tabId }: { threadId: string; tabId: string }) {
  const assignments = useBrowserAgentStore((s) => s.tabs);
  const spaceId = assignments.get(tabId);
  const name = useBrowserAgentStore((s) => spaceId && s.workspaces.get(spaceId)?.name);
  const tabs = useRightPanelStore((s) => s.panels.get(threadId)?.tabs);
  if (!spaceId) return null;
  return (
    <nav
      aria-label="空间标签页"
      className="flex min-w-0 shrink-0 items-center gap-1 overflow-x-auto border-b border-default px-2 py-1"
    >
      <span className="max-w-28 shrink-0 truncate pe-1 text-xs text-secondary">{name || "浏览空间"}</span>
      {tabs
        ?.filter((t) => t.kind === "browser" && assignments.get(t.id) === spaceId)
        .map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={t.id === tabId ? "outline" : "ghost"}
            aria-pressed={t.id === tabId}
            onClick={() => useRightPanelStore.getState().showBrowserTab(threadId, t.id)}
          >
            <span className="max-w-32 truncate">{t.title || "新标签页"}</span>
          </Button>
        ))}
      <Button
        size="sm"
        variant="ghost"
        aria-label="在空间中新建标签页"
        onClick={() =>
          void desktopBrowser()
            ?.automation.addPage(threadId, spaceId)
            .catch(() => toast.error("打开标签页失败"))
        }
      >
        <Plus size={14} />
      </Button>
    </nav>
  );
}
