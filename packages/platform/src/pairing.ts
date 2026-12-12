export const scanPairingMessage = "pi:scan-pairing";
export const mobileClientParameter = "pi-client";
export const mobileClientValue = "mobile";
const pairingPrefix = "#pi-pair?";

export interface PairingInvitation {
  relay: string;
  code: string;
}

export function webEntry(value: string) {
  try {
    const url = new URL(value.trim());
    if (url.protocol === "https:" && url.hostname && !url.username && !url.password) return url;
  } catch {
    return null;
  }
  return null;
}

export function mobileEntry(url: URL) {
  const entry = new URL(url.href);
  entry.searchParams.set(mobileClientParameter, mobileClientValue);
  entry.hash = "";
  return entry;
}

export function pairingLink(web: URL, relay: URL, code: string) {
  const entry = mobileEntry(web);
  entry.hash = `${pairingPrefix}${new URLSearchParams({ relay: relay.href, code })}`;
  return entry.href;
}

export function readPairing(url: URL): PairingInvitation | null {
  if (
    url.searchParams.get(mobileClientParameter) !== mobileClientValue ||
    !url.hash.startsWith(pairingPrefix)
  ) {
    return null;
  }
  const params = new URLSearchParams(url.hash.slice(pairingPrefix.length));
  const relay = params.get("relay");
  const code = params.get("code");
  if (!relay || !/^wss:\/\//i.test(relay) || !code || !/^[\w-]{32,128}$/.test(code)) return null;
  return { relay, code };
}

export function hasPairingFragment(url: URL) {
  return url.hash.startsWith(pairingPrefix);
}
