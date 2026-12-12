import { randomBytes } from "node:crypto";
import { hostname } from "node:os";
import type { DatabaseSync } from "node:sqlite";
import {
  ApplicationError,
  mobileRelayUrlSchema,
  mobileWebUrlSchema,
  relayAddress,
  type MethodParams,
  type MethodResult,
} from "@pi-desktop/protocol";
import { getOrCreateSetting, getSetting, setSetting } from "@pi-desktop/storage";
import { startRelayConnector, type RelayConnectorOptions } from "../transport/relay-connector.js";

const relayUrlKey = "desktop_relay_url";
const webUrlKey = "mobile_web_url";
type Connector = ReturnType<typeof startRelayConnector>;
type Setup = MethodResult<"mobilePairing.setup">;

type Connection = { url: string; connector: Connector };

export class DesktopRelay {
  private active?: Connection;
  private cancelConfiguration?: () => void;
  private closed = false;

  constructor(
    private db: DatabaseSync,
    private openPeer: Parameters<typeof startRelayConnector>[2],
    private defaults?: Partial<Setup>,
  ) {}

  start(config?: RelayConnectorOptions) {
    const saved = mobileRelayUrlSchema.safeParse(getSetting(this.db, relayUrlKey)).data;
    const address = config?.url ?? saved;
    if (!address) return;
    const url = relayAddress(address).href;
    const onRegistered = config?.onRegistered;
    const connector = this.open(url, {
      name: config?.name ?? hostname(),
      onRegistered: (serverId) => {
        if (this.defaults && url.startsWith("wss:")) setSetting(this.db, relayUrlKey, url);
        onRegistered?.(serverId);
      },
    });
    this.active = { url, connector };
  }

  setup(): Setup {
    return {
      relayUrl:
        mobileRelayUrlSchema.safeParse(this.active?.url ?? getSetting(this.db, relayUrlKey)).data ??
        this.defaults?.relayUrl ??
        null,
      webUrl: this.webUrl(),
    };
  }

  status(): MethodResult<"mobilePairing.status"> {
    const connection = this.active;
    return {
      relay: !connection
        ? "unconfigured"
        : connection.url.startsWith("wss:")
          ? connection.connector.pairingStatus()
          : "insecure",
      webUrl: this.webUrl(),
    };
  }

  async configure({ relayUrl, webUrl }: MethodParams<"mobilePairing.connect">) {
    if (this.cancelConfiguration) {
      throw new ApplicationError("relayConfigurationInProgress", "中转正在连接。");
    }
    if (this.closed) throw this.unavailable();
    const url = relayAddress(relayUrl).href;
    let connector: Connector | undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      await new Promise<void>((resolve, reject) => {
        this.cancelConfiguration = () => reject(this.unavailable());
        deadline = setTimeout(() => reject(this.unavailable()), 9_000).unref();
        connector = this.open(url, {
          name: hostname(),
          onRegistered: () => resolve(),
          onRejected: () => reject(this.unavailable()),
        });
      });
      if (!connector || this.closed) throw this.unavailable();
      this.db.exec("BEGIN IMMEDIATE");
      try {
        setSetting(this.db, webUrlKey, webUrl);
        setSetting(this.db, relayUrlKey, url);
        this.db.exec("COMMIT");
      } catch (error) {
        this.db.exec("ROLLBACK");
        throw error;
      }
      this.active?.connector.close();
      this.active = { url, connector };
      return this.status();
    } finally {
      this.cancelConfiguration = undefined;
      clearTimeout(deadline);
      if (connector !== this.active?.connector) connector?.close();
    }
  }

  async issue(webUrl: string): Promise<MethodResult<"mobilePairing.create">> {
    const connection = this.active;
    if (!connection?.url.startsWith("wss:") || connection.connector.pairingStatus() !== "ready")
      throw this.unavailable();
    const invitation = await connection.connector.issuePairing();
    if (this.closed || connection !== this.active) throw this.unavailable();
    setSetting(this.db, webUrlKey, webUrl);
    return { ...invitation, relayUrl: connection.url };
  }

  async devices(): Promise<MethodResult<"mobilePairing.devices">> {
    const connection = this.active;
    if (!connection) throw this.unavailable();
    const devices = await connection.connector.listDevices();
    if (this.closed || connection !== this.active) throw this.unavailable();
    return devices;
  }

  async revokeDevice(deviceId: string): Promise<MethodResult<"mobilePairing.revokeDevice">> {
    const connection = this.active;
    if (!connection) throw this.unavailable();
    return connection.connector.revokeDevice(deviceId);
  }

  close() {
    this.closed = true;
    this.cancelConfiguration?.();
    this.active?.connector.close();
  }

  private webUrl() {
    return mobileWebUrlSchema.safeParse(getSetting(this.db, webUrlKey)).data ?? this.defaults?.webUrl ?? null;
  }

  private open(url: string, options: Omit<RelayConnectorOptions, "url">) {
    const agent = getOrCreateSetting(this.db, `relay_agent:${url}`, () =>
      randomBytes(32).toString("base64url"),
    );
    return startRelayConnector({ ...options, url }, agent, this.openPeer);
  }

  private unavailable() {
    return new ApplicationError("relayUnavailable", "无法连接 WebSocket 中转。");
  }
}
