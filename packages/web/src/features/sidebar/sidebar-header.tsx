import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { CloseIcon, SearchCompactIcon, SearchIcon } from "@pi-desktop/ui/components/icons";
import { PiLogo } from "@pi-desktop/ui/components/pi-logo";
import { Tooltip } from "@pi-desktop/ui/components/tooltip";
import { FocusChatCompactIcon, FocusChatIcon } from "@/components/icons";
import { useWorkspaceStore } from "../workspace/store";
import { useSidebarActivity } from "./activity/store";
import { SidebarActions } from "./sidebar-actions";
import sidebarStyles from "./sidebar.module.css";
import iconSourceStyles from "../../components/icon-source.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";

export function SidebarHeader({ compact, scrolled }: { compact: boolean; scrolled: boolean }) {
  const { t } = useLingui();
  const focused = useSidebarActivity((state) => state.focused);
  const toggleFocused = useSidebarActivity((state) => state.toggleFocused);
  const set = useWorkspaceStore((state) => state.set);
  const focusLabel = t`Focus current chat`;
  return (
    <div
      className={cn(
        sidebarStyles.header,
        "relative z-10 -mb-(--sidebar-scroll-header-spacing) flex shrink-0 flex-col gap-(--sidebar-navigation-header-gap) px-row-x",
        compact ? "pb-(--sidebar-scroll-header-spacing)" : "pb-1",
        !compact && scrolled && "divider-hairline-block-end",
      )}
    >
      <div
        data-sidebar-header-toolbar=""
        className="@container/navigation-header ms-2 flex h-[var(--sidebar-navigation-header-height,calc(var(--spacing)*8))] items-center pe-1"
      >
        {compact ? (
          <>
            <IconButton aria-label={t`Hide sidebar`} onClick={() => set({ sidebarOpen: false })}>
              <CloseIcon />
            </IconButton>
            <span className="min-w-0 truncate text-lg font-semibold text-emphasis">Pi Mobile</span>
          </>
        ) : (
          <PiLogo aria-label="Pi" role="img" className="ms-1 size-5 shrink-0 text-emphasis" />
        )}
        <div className="ms-auto flex items-center gap-toolbar-action">
          <div className="flex shrink-0 items-center gap-toolbar-action [--side-tooltip:bottom]">
            <Tooltip content={focusLabel} side="bottom">
              <IconButton
                className="[--button-ring-offset:0px] [--display-icon-compact:contents] [--display-icon-leading:none]"
                size="sm"
                iconSize="sm"
                variant={focused ? "soft" : "ghost"}
                color={focused ? "info" : "secondary"}
                suppressActiveStyle
                aria-label={focusLabel}
                aria-controls="sidebar-thread-list"
                aria-pressed={focused}
                onClick={toggleFocused}
              >
                <span className={iconSourceStyles.compactSource} aria-hidden="true">
                  <FocusChatCompactIcon />
                </span>
                <span className={iconSourceStyles.leadingSource} aria-hidden="true">
                  <FocusChatIcon />
                </span>
              </IconButton>
            </Tooltip>
            <IconButton
              className="[--button-ring-offset:0px] [--display-icon-compact:contents] [--display-icon-leading:none]"
              size="sm"
              iconSize="sm"
              aria-label={t`Search`}
              aria-haspopup="dialog"
              onClick={() => set({ searchOpen: true })}
            >
              <span aria-hidden="true" className="relative inline-flex shrink-0 icon-leading">
                <span className="inline-flex">
                  <span className={iconSourceStyles.compactSource} aria-hidden="true">
                    <SearchCompactIcon />
                  </span>
                  <span className={iconSourceStyles.leadingSource} aria-hidden="true">
                    <SearchIcon />
                  </span>
                </span>
              </span>
            </IconButton>
          </div>
        </div>
      </div>
      {!compact && <SidebarActions />}
    </div>
  );
}
