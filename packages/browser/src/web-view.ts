import { useCallback, useRef, useState } from "react";
import type {
  DidFailLoadEvent,
  DidNavigateEvent,
  DidNavigateInPageEvent,
  DidStartNavigationEvent,
  PageTitleUpdatedEvent,
  WebviewTag,
} from "electron";
import type { DesktopBrowser } from "@pi-desktop/platform/renderer";
import { parseWebAddress } from "./runtime";

interface PageState {
  url?: string;
  loading: boolean;
  failed: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
}

function mountWebView(
  container: HTMLDivElement,
  partition: string,
  initialUrl: string | undefined,
  update: (value: Partial<PageState>) => void,
  onTitle: (title: string) => void,
  onGuest?: (id: number) => void,
) {
  const guest: WebviewTag = document.createElement("webview");
  // Route popup requests to the desktop guest's deny-by-default window-open handler.
  guest.allowpopups = true;
  guest.partition = partition;
  guest.style.width = "100%";
  guest.style.height = "100%";
  const subscriptions = new AbortController();
  const events: HTMLElement = guest;
  const on = <E extends Event>(type: string, listener: (event: E) => void) =>
    events.addEventListener(type, listener as EventListener, { signal: subscriptions.signal });
  let requested = initialUrl;
  let firstAddress = initialUrl;
  let committed: string | undefined;
  let ready = false;
  let attaching = Boolean(initialUrl);
  let failed = false;

  function history() {
    return ready
      ? { canGoBack: guest.canGoBack(), canGoForward: guest.canGoForward() }
      : { canGoBack: false, canGoForward: false };
  }

  function load(url: string) {
    requested = url;
    failed = false;
    update({ url, loading: true, failed: false });
    if (ready) {
      if (guest.getURL() === url) guest.reload();
      else guest.src = url;
    } else if (!attaching) {
      firstAddress = url;
      attaching = true;
      guest.src = url;
    }
  }

  function commit(value: string) {
    const url = parseWebAddress(value);
    if (!url) return;
    committed = url.href;
    requested = url.href;
    failed = false;
    update({ url: url.href, failed: false, ...history() });
  }

  // The guest id is only readable once the webview is ready, which may be after did-attach on a slow page.
  let reported = false;
  function reportGuest() {
    if (reported || !onGuest) return;
    try {
      onGuest(guest.getWebContentsId());
      reported = true;
    } catch {
      // Retried on dom-ready.
    }
  }

  on("did-attach", () => {
    ready = true;
    attaching = false;
    reportGuest();
    // An address submitted during attachment may differ from the initial src.
    if (requested && requested !== firstAddress) guest.src = requested;
  });
  on<DidStartNavigationEvent>("did-start-navigation", (event) => {
    const url = event.isMainFrame && !event.isInPlace && parseWebAddress(event.url);
    if (url && !(attaching && requested !== firstAddress)) {
      failed = false;
      requested = url.href;
      update({ url: url.href, loading: true, failed: false });
    }
  });
  on<DidNavigateEvent>("did-navigate", ({ url }) => commit(url));
  on<DidNavigateInPageEvent>("did-navigate-in-page", ({ url, isMainFrame }) => {
    if (isMainFrame) commit(url);
  });
  on<PageTitleUpdatedEvent>("page-title-updated", ({ title }) => onTitle(title));
  on("dom-ready", () => {
    ready = true;
    attaching = false;
    reportGuest();
  });
  on("did-stop-loading", () => {
    if (!failed && committed) requested = committed;
    update({ url: requested, loading: false, failed: failed || !committed, ...history() });
  });
  on<DidFailLoadEvent>("did-fail-load", ({ isMainFrame, errorCode }) => {
    if (isMainFrame && errorCode !== -3) {
      failed = true;
      update({ loading: false, failed: true, ...history() });
    }
  });
  on("render-process-gone", () => {
    ready = false;
    attaching = false;
    failed = true;
    update({ loading: false, failed: true, ...history() });
  });
  if (initialUrl) guest.src = initialUrl;
  container.append(guest);

  return {
    load,
    reload: () => {
      if (requested) load(requested);
    },
    goBack: () => {
      if (ready && guest.canGoBack()) guest.goBack();
    },
    goForward: () => {
      if (ready && guest.canGoForward()) guest.goForward();
    },
    close() {
      subscriptions.abort();
      guest.remove();
    },
  };
}

export function useWebView(
  desktop: DesktopBrowser,
  initialUrl: string | undefined,
  onTitle: (title: string) => void,
  onGuest?: (id: number) => void,
) {
  const [page, setPage] = useState<PageState>({
    url: initialUrl,
    loading: Boolean(initialUrl),
    failed: false,
    canGoBack: false,
    canGoForward: false,
  });
  const view = useRef<ReturnType<typeof mountWebView>>(null);
  const { partition } = desktop;
  const ref = useCallback(
    (container: HTMLDivElement | null) => {
      if (!container) return;
      const mounted = mountWebView(
        container,
        partition,
        initialUrl,
        (patch) => {
          setPage((previous) => ({ ...previous, ...patch }));
        },
        onTitle,
        onGuest,
      );
      view.current = mounted;
      return () => {
        mounted.close();
        view.current = null;
      };
    },
    [initialUrl, onGuest, onTitle, partition],
  );

  return {
    ...page,
    ref,
    navigate: (url: string) => view.current?.load(url),
    goBack: () => view.current?.goBack(),
    goForward: () => view.current?.goForward(),
    reload: () => view.current?.reload(),
  };
}
