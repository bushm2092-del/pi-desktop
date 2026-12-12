import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { relayAddress, relayPairedHostSchema } from "@pi-desktop/protocol";
import { create } from "zustand";

export interface RemoteHost {
  name: string;
  relayUrl: string;
  serverId: string;
  token: string;
}

export function remoteHostKey({ relayUrl, serverId }: RemoteHost) {
  return JSON.stringify([relayUrl, serverId]);
}

const storageKey = "pi-desktop.remote-hosts";
const selectionKey = "pi-desktop.mobile-active-host";

function storedSelection(hosts: RemoteHost[]) {
  if (rendererPlatform.kind !== "mobile") return null;
  try {
    const key = localStorage.getItem(selectionKey);
    return hosts.some((host) => remoteHostKey(host) === key) ? key : null;
  } catch {
    return null;
  }
}

export function rememberMobileHost(key: string | null) {
  if (rendererPlatform.kind !== "mobile") return;
  try {
    if (key) localStorage.setItem(selectionKey, key);
    else localStorage.removeItem(selectionKey);
  } catch {
    // The selected host can still be used for this page session.
  }
}

function storedHosts(): RemoteHost[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(saved)) return [];
    return saved.flatMap((entry: unknown) => {
      const paired = relayPairedHostSchema.safeParse(entry);
      if (
        !paired.success ||
        !entry ||
        typeof entry !== "object" ||
        !("relayUrl" in entry) ||
        typeof entry.relayUrl !== "string"
      )
        return [];
      try {
        return [{ ...paired.data, relayUrl: relayAddress(entry.relayUrl).href }];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

interface RemoteHosts {
  hosts: RemoteHost[];
  activeKey: string | null;
  revision: number;
  saveHost: (host: RemoteHost) => void;
  removeHost: (key: string) => void;
}

const hosts = storedHosts();

export const useRemoteHosts = create<RemoteHosts>((set) => ({
  hosts,
  activeKey: storedSelection(hosts),
  revision: 0,
  saveHost: (host) =>
    set(({ hosts }) => {
      const key = remoteHostKey(host);
      const exists = hosts.some((item) => remoteHostKey(item) === key);
      const next = exists
        ? hosts.map((item) => (remoteHostKey(item) === key ? host : item))
        : [...hosts, host];
      localStorage.setItem(storageKey, JSON.stringify(next));
      return { hosts: next };
    }),
  removeHost: (key) =>
    set(({ hosts }) => {
      const next = hosts.filter((item) => remoteHostKey(item) !== key);
      localStorage.setItem(storageKey, JSON.stringify(next));
      return { hosts: next };
    }),
}));

export function activeHost({ hosts, activeKey }: Pick<RemoteHosts, "hosts" | "activeKey">) {
  return hosts.find((host) => remoteHostKey(host) === activeKey) ?? null;
}
