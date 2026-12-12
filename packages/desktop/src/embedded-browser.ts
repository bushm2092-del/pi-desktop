import { handleBrowserDownload } from "./browser/downloads.js";
import { app, session, shell, type Certificate, type WebContents } from "electron";

// Persistent, so sites the user or the Agent signed in to stay signed in across restarts.
export const browserPartition = "persist:pi-embedded-browser";

function webAddress(value: unknown) {
  if (typeof value !== "string") return null;
  const url = URL.parse(value);
  return url && ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url : null;
}

export function protectWorkspaceBrowser(contents: WebContents, workspaceUrl: string, backendUrl: string) {
  const workspace = new URL(workspaceUrl);
  const workspacePorts = new Set([workspace.port || "80", new URL(backendUrl).port || "80"]);
  const isWorkspaceRequest = (url: URL) => {
    const port = url.port || (["https:", "wss:"].includes(url.protocol) ? "443" : "80");
    const hostname = url.hostname.replace(/\.$/, "");
    return (
      workspacePorts.has(port) &&
      (hostname === workspace.hostname ||
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname === "[::1]" ||
        hostname.startsWith("127."))
    );
  };
  const guestAddress = (value: string) => {
    const url = webAddress(value);
    return url && !isWorkspaceRequest(url);
  };

  const guests = new WeakSet<WebContents>();
  const guestSession = session.fromPartition(browserPartition);
  guestSession.setPermissionCheckHandler(() => false);
  guestSession.setPermissionRequestHandler((_guest, _permission, callback) => callback(false));
  guestSession.setDevicePermissionHandler(() => false);
  const denyClientCertificate = (
    event: Electron.Event,
    requester: WebContents | null,
    _url: string,
    _certificates: Certificate[],
    callback: (certificate?: Certificate) => void,
  ) => {
    if (requester && requester.session !== guestSession) return;
    event.preventDefault();
    callback();
  };
  app.on("select-client-certificate", denyClientCertificate);
  const denyDownload = handleBrowserDownload;
  guestSession.on("will-download", denyDownload);
  guestSession.webRequest.onBeforeRequest((details, callback) => {
    const url = URL.parse(details.url);
    const navigation = details.resourceType === "mainFrame" || details.resourceType === "subFrame";
    callback({ cancel: !url || isWorkspaceRequest(url) || (navigation && !guestAddress(details.url)) });
  });

  contents.on("will-navigate", (event) => {
    if (URL.parse(event.url)?.origin !== workspace.origin) event.preventDefault();
  });
  contents.on("will-redirect", (event) => {
    if (event.isMainFrame && URL.parse(event.url)?.origin !== workspace.origin) event.preventDefault();
  });
  contents.setWindowOpenHandler(({ url }) => {
    const address = webAddress(url);
    if (address && URL.parse(contents.getURL())?.origin === workspace.origin) {
      void shell.openExternal(address.href).catch(console.error);
    }
    return { action: "deny" };
  });
  contents.on("will-attach-webview", (event, preferences, params) => {
    if (
      URL.parse(contents.getURL())?.origin !== workspace.origin ||
      (params.src !== "about:blank" && !guestAddress(params.src)) ||
      params.partition !== browserPartition ||
      params.webpreferences ||
      params.preload ||
      params.httpreferrer ||
      params.blinkfeatures ||
      params.disableblinkfeatures
    ) {
      event.preventDefault();
      return;
    }
    delete preferences.preload;
    Object.assign(preferences, {
      session: guestSession,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      webviewTag: false,
      allowRunningInsecureContent: false,
      navigateOnDragDrop: false,
      plugins: false,
      disablePopups: false,
    } satisfies Electron.WebPreferences & { disablePopups: boolean });
  });

  contents.on("did-attach-webview", (_event, guest) => {
    guests.add(guest);
    guest.setWindowOpenHandler(() => ({ action: "deny" }));
    const checkNavigation = (event: { url: string; preventDefault(): void }) => {
      if (!guestAddress(event.url)) event.preventDefault();
    };
    guest.on("will-frame-navigate", checkNavigation);
    guest.on("will-redirect", checkNavigation);
  });

  contents.once("destroyed", () => {
    app.off("select-client-certificate", denyClientCertificate);
    guestSession.off("will-download", denyDownload);
  });

  return { guests, acceptsUrl: (url: string) => Boolean(guestAddress(url)) };
}
