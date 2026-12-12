import { BrowserFrame, desktopBrowser, useWebView, type DesktopBrowser } from "@pi-desktop/browser";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { useLingui } from "@lingui/react/macro";
import { useCallback, useState, type ComponentProps, type ReactNode } from "react";
import { useRightPanelStore, type BrowserTab as BrowserTabState } from "../store";
import { displayHost, normalizeAddress } from "./address";
import { toast } from "@pi-desktop/ui/components/toast";
import { AgentOverlay } from "./agent-overlay";
import { useBrowserAgentStore } from "./browser-agent-store";


import { BrowserBlocked } from "./browser-states";
import { BrowserToolbar } from "./browser-toolbar";
import { usePageProbe } from "./use-page-probe";

/** 同源页面会和应用共享存储和登录凭证，不允许内嵌。 */
function isWorkspaceAddress(url: string | undefined) {
  if (!url) return false;
  const rpcUrl = document.querySelector<HTMLMetaElement>('meta[name="pi-rpc-url"]')?.content;
  const rpcOrigin = rpcUrl && URL.parse(rpcUrl.replace(/^ws/, "http"))?.origin;
  const origin = new URL(url).origin;
  return origin === location.origin || origin === rpcOrigin;
}

function canEmbedInDesktop(url: string) {
  if (isWorkspaceAddress(url)) return false;
  const address = new URL(url);
  const app = new URL(location.href);
  const host = address.hostname.replace(/\.$/, "");
  const appPort = app.port || (app.protocol === "https:" ? "443" : "80");
  const destinationPort = address.port || (address.protocol === "https:" ? "443" : "80");
  const loopback =
    host === "localhost" || host.endsWith(".localhost") || host.startsWith("127.") || host === "[::1]";
  return !loopback || appPort !== destinationPort;
}

function BrowserTabLayout({
  tabId,
  toolbar,
  children,
}: {
  tabId: string;
  toolbar: Omit<ComponentProps<typeof BrowserToolbar>, "onOpenExternal" | "onCopyLink" | "onClose">;
  children: (openExternal: () => void) => ReactNode;
}) {
  const { url } = toolbar;
  const openExternal = () => {
    if (url) rendererPlatform.openExternal(url);
  };
  return (
    <div className="flex size-full min-h-0 flex-col">

      <BrowserToolbar
        {...toolbar}
        onOpenExternal={openExternal}
        onCopyLink={() => url && void navigator.clipboard.writeText(url)}
        onClose={() => useRightPanelStore.getState().closeTab(tabId)}
      />
      <div className="relative min-h-0 flex-1 overflow-hidden" data-browser-content="true">
        {children(openExternal)}
      </div>
    </div>
  );
}

export function BrowserTab({ tab }: { tab: BrowserTabState }) {
  const desktop = desktopBrowser();
  return desktop ? <DesktopBrowserTab tab={tab} desktop={desktop} /> : <WebBrowserTab tab={tab} />;
}

function WebBrowserTab({ tab }: { tab: BrowserTabState }) {
  const { t } = useLingui();
  const { navigate, goBack, goForward, reload } = useRightPanelStore.getState();
  const url = tab.history[tab.index];
  const workspaceAddress = isWorkspaceAddress(url);
  const { blocked: frameBlocked, finalUrl } = usePageProbe(
    tab.id,
    workspaceAddress ? undefined : url,
    tab.reloadKey,
  );
  const protectedAddress = workspaceAddress || isWorkspaceAddress(finalUrl);
  const blocked = frameBlocked || protectedAddress;
  const [loaded, setLoaded] = useState<string>();
  const loadKey = `${tab.reloadKey}:${url}`;
  return (
    <BrowserTabLayout
      tabId={tab.id}
      toolbar={{
        url,
        loading: Boolean(url) && !blocked && loaded !== loadKey,
        canGoBack: tab.index > 0,
        canGoForward: tab.index < tab.history.length - 1,
        onBack: () => goBack(tab.id),
        onForward: () => goForward(tab.id),
        onReload: () => reload(tab.id),
        onSubmit: (address) => navigate(tab.id, address),
      }}
    >
      {(openExternal) => {
        if (!url) return <p className="p-5 text-secondary">在地址栏输入网址</p>;
        if (blocked) {
          return (
            <BrowserBlocked
              host={displayHost(url)}
              message={
                protectedAddress
                  ? t`Pi pages can't be opened in the embedded browser for security reasons.`
                  : t`This site blocks embedding through X-Frame-Options or Content Security Policy.`
              }
              onOpenExternal={openExternal}
            />
          );
        }
        return (
          <BrowserFrame
            url={url}
            reloadKey={tab.reloadKey}
            title={tab.title || t`Browser`}
            className="size-full border-0 bg-white"
            onLoad={() => setLoaded(loadKey)}
          />
        );
      }}
    </BrowserTabLayout>
  );
}

function DesktopBrowserTab({ tab, desktop }: { tab: BrowserTabState; desktop: DesktopBrowser }) {
  const { t } = useLingui();

  const initialUrl = tab.history[tab.index] ?? "about:blank";
  const blocked = Boolean(initialUrl && !canEmbedInDesktop(initialUrl));
  const onTitle = useCallback(
    (title: string) => {
      useRightPanelStore.getState().setBrowserMeta(tab.id, { title });
    },
    [tab.id],
  );
  const onGuest = useCallback((guestId: number) => {
    if (tab.threadId) desktop.automation.bindGuest(tab.threadId, tab.id, guestId);
  }, [desktop, tab.id, tab.threadId]);
  const view = useWebView(desktop, blocked ? undefined : initialUrl, onTitle, onGuest);
  const shared = useBrowserAgentStore((store) => store.tabs.has(tab.id) && store.tabs.get(tab.id) !== undefined);
  const { threadId } = tab;
  const share =
    threadId && !shared
      ? () => void desktop.automation.control(threadId, "grant", tab.id).catch(() => toast.error(t`Could not change browser control`))
      : undefined;
  const url = view.url ?? initialUrl;
  return (
    <BrowserTabLayout
      tabId={tab.id}
      toolbar={{
        url,
        loading: view.loading,
        canGoBack: view.canGoBack,
        canGoForward: view.canGoForward,
        onBack: view.goBack,
        onForward: view.goForward,
        onReload: view.reload,
        onShareWithAgent: share,
        onSubmit: (address) => {
          const url = normalizeAddress(address);
          if (!url || !canEmbedInDesktop(url)) return false;
          view.navigate(url);
          return true;
        },
      }}
    >
      {(openExternal) => (
        <>
          <div ref={view.ref} className="size-full bg-white" aria-label={tab.title || t`Browser`} />
          {tab.threadId ? <AgentOverlay tabId={tab.id} threadId={tab.threadId} /> : null}
          {url === "about:blank" && !view.url?.startsWith("http") ? (
            <div className="absolute inset-0 grid place-items-center bg-background text-sm text-secondary">在地址栏输入网址</div>
          ) : view.failed || (!view.url && blocked) || !url ? (
            <div className="absolute inset-0 bg-background">
              {!url ? (
                <p className="p-5 text-secondary">在地址栏输入网址</p>
              ) : (
                <BrowserBlocked
                  host={displayHost(url)}
                  message={
                    !view.url && blocked
                      ? t`Pi pages can't be opened in the embedded browser for security reasons.`
                      : t`Could not load this page. Try reloading or opening it in your browser.`
                  }
                  onOpenExternal={openExternal}
                />
              )}
            </div>
          ) : null}
        </>
      )}
    </BrowserTabLayout>
  );
}
