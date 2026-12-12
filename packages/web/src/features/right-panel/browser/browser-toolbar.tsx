import { useLingui } from "@lingui/react/macro";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { BackIcon, ReloadIcon } from "../icons";
import { AddressBar } from "./address-bar";
import { BrowserMenu } from "./browser-menu";
import styles from "../viewer-controls.module.css";
import { cn } from "@pi-desktop/ui/lib/utils";
import { iconClass } from "@pi-desktop/ui/lib/icon-class";

interface BrowserToolbarProps {
  url: string | undefined;
  loading: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onReload: () => void;
  onSubmit: (address: string) => boolean;
  onOpenExternal: () => void;
  onCopyLink: () => void;
  onClose: () => void;
  onShareWithAgent?: () => void;
}

export function BrowserToolbar(props: BrowserToolbarProps) {
  const { t } = useLingui();
  const { url, loading, canGoBack, canGoForward } = props;
  return (
    <div
      className="@container/browser-toolbar flex h-12 shrink-0 items-center gap-1.5 px-2 [--viewer-control-height:calc(var(--spacing)*8)]"
      data-browser-toolbar="true"
    >
      <div
        className={cn(
          styles.capsule,
          styles.controlSurface,
          styles.group,
          styles.joined,
          "inline-flex shrink-0 items-center gap-0 rounded-full text-default",
        )}
        role="group"
        aria-label={t`Navigation`}
      >
        <IconButton size="sm" radius="full" iconSize="sm" disabled={!canGoBack} aria-label={t`Back`} onClick={props.onBack}>
          <BackIcon />
        </IconButton>
        <IconButton
          size="sm"
          radius="full"
          iconSize="sm"
          disabled={!canGoForward}
          aria-label={t`Forward`}
          onClick={props.onForward}
        >
          <BackIcon className={cn(iconClass, "-scale-x-100")} />
        </IconButton>
        <span aria-hidden="true" className={styles.divider} />
        <IconButton
          size="sm"
          radius="full"
          iconSize="sm"
          disabled={!url}
          aria-busy={loading}
          aria-label={t`Reload page`}
          onClick={props.onReload}
        >
          <ReloadIcon />
        </IconButton>
      </div>
      <AddressBar url={url} onSubmit={props.onSubmit} onOpenExternal={props.onOpenExternal} />
      <div className={cn(styles.capsule, styles.controlSurface, styles.group, "shrink-0 rounded-full")}>
        <BrowserMenu
          url={url}
          onReload={props.onReload}
          onOpenExternal={props.onOpenExternal}
          onCopyLink={props.onCopyLink}
          onClose={props.onClose}
          onShareWithAgent={props.onShareWithAgent}
        />
      </div>
    </div>
  );
}
