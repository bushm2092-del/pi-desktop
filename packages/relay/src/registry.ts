import { createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { RelayDevicePlatform } from "@pi-desktop/protocol";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const secret = () => randomBytes(32).toString("base64url");
const pairingLifetime = 10 * 60 * 1000;
type HostRow = { id: string; name: string };
type DeviceRow = { id: string; platform: RelayDevicePlatform | null; pairedAt: number | null };

export class RelayRegistry {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    try {
      this.db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        PRAGMA busy_timeout = 5000;
        CREATE TABLE IF NOT EXISTS relay_hosts (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          agent_hash TEXT NOT NULL UNIQUE
        );
        CREATE TABLE IF NOT EXISTS relay_pairings (
          code_hash TEXT PRIMARY KEY,
          server_id TEXT NOT NULL REFERENCES relay_hosts(id) ON DELETE CASCADE,
          expires_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS relay_devices (
          token_hash TEXT PRIMARY KEY,
          server_id TEXT NOT NULL REFERENCES relay_hosts(id) ON DELETE CASCADE,
          device_id TEXT NOT NULL,
          paired_at INTEGER,
          platform TEXT
        );
      `);
      this.migrateDevices();
    } catch (error) {
      this.db.close();
      throw error;
    }
  }

  private migrateDevices() {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      if (!this.db.prepare("SELECT 1 FROM pragma_table_info('relay_devices') WHERE name = 'device_id'").get()) {
        this.db.exec(`
          ALTER TABLE relay_devices ADD COLUMN device_id TEXT;
          ALTER TABLE relay_devices ADD COLUMN paired_at INTEGER;
          ALTER TABLE relay_devices ADD COLUMN platform TEXT;
          UPDATE relay_devices SET device_id = lower(hex(randomblob(16)));
        `);
      }
      this.db.exec(`
        CREATE UNIQUE INDEX IF NOT EXISTS relay_devices_server_device ON relay_devices (server_id, device_id);
        COMMIT;
      `);
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  registerAgent(name: string, agentToken: string) {
    const host = this.db.prepare(`
      INSERT INTO relay_hosts (id, name, agent_hash) VALUES (?, ?, ?)
      ON CONFLICT(agent_hash) DO UPDATE SET name = excluded.name
      RETURNING id
    `).get(randomUUID(), name, hash(agentToken)) as Pick<HostRow, "id">;
    return host.id;
  }

  issuePairing(serverId: string) {
    const host = this.db.prepare("SELECT id FROM relay_hosts WHERE id = ?").get(serverId);
    if (!host) return;
    const code = secret();
    const now = Date.now();
    const expiresAt = now + pairingLifetime;
    this.db.prepare("DELETE FROM relay_pairings WHERE expires_at <= ?").run(now);
    this.db
      .prepare("INSERT INTO relay_pairings VALUES (?, ?, ?)")
      .run(hash(code), serverId, expiresAt);
    return { code, expiresAt };
  }

  redeemPairing(code: string, platform: RelayDevicePlatform | null) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const pairing = this.db
        .prepare("DELETE FROM relay_pairings WHERE code_hash = ? AND expires_at > ? RETURNING server_id")
        .get(hash(code), Date.now()) as { server_id: string } | undefined;
      if (!pairing) {
        this.db.exec("COMMIT");
        return;
      }
      const host = this.db
        .prepare("SELECT id, name FROM relay_hosts WHERE id = ?")
        .get(pairing.server_id) as HostRow;
      const token = secret();
      this.db
        .prepare("INSERT INTO relay_devices (token_hash, server_id, device_id, paired_at, platform) VALUES (?, ?, ?, ?, ?)")
        .run(hash(token), host.id, randomBytes(16).toString("hex"), Date.now(), platform);
      this.db.exec("COMMIT");
      return { serverId: host.id, name: host.name, token };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  authenticateDevice(serverId: string, token: string) {
    const device = this.db
      .prepare("SELECT device_id AS id FROM relay_devices WHERE token_hash = ? AND server_id = ?")
      .get(hash(token), serverId) as { id: string } | undefined;
    return device?.id;
  }

  listDevices(serverId: string) {
    return this.db
      .prepare(`
        SELECT device_id AS id, platform, paired_at AS pairedAt
        FROM relay_devices WHERE server_id = ? ORDER BY paired_at DESC, device_id
      `)
      .all(serverId) as DeviceRow[];
  }

  revokeDevice(serverId: string, deviceId: string) {
    this.db.prepare("DELETE FROM relay_devices WHERE server_id = ? AND device_id = ?").run(serverId, deviceId);
  }

  close() {
    this.db.close();
  }
}
