import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { BusinessErrorCode, JsonRpcErrorCode, relayDeviceRevokedCloseCode, relaySocketUrl } from "@pi-desktop/protocol";
import { connect } from "../../server/test/support/peer.mjs";
import { fixtureModel, startProvider } from "../../server/test/support/provider.mjs";
import { startRelay } from "../dist/relay.js";
import { RelayRegistry } from "../dist/registry.js";

test(
  "paired devices route requests and Pi events to the right host across reconnects",
  { timeout: 30_000 },
  async (t) => {
    const root = await realpath(await mkdtemp(join(tmpdir(), "pi-relay-")));
    const agentDir = join(root, "pi");
    const previous = process.env.PI_CODING_AGENT_DIR;
    process.env.PI_CODING_AGENT_DIR = agentDir;
    const provider = await startProvider(agentDir);
    const { startServer } = await import("../../server/dist/server.js");
    const databasePath = join(root, "relay.sqlite");
    let relay = await startRelay({ port: 0, databasePath });
    const actors = new Set();
    const peers = new Set();
    const registry = new RelayRegistry(databasePath);
    const url = `ws://127.0.0.1:${relay.port}`;

    t.after(async () => {
      await Promise.all([...peers].map((peer) => peer.close()));
      await Promise.all([...actors].map((server) => server.close()));
      await relay.close();
      registry.close();
      await provider.close();
      if (previous === undefined) delete process.env.PI_CODING_AGENT_DIR;
      else process.env.PI_CODING_AGENT_DIR = previous;
      await rm(root, { recursive: true, force: true });
    });

    async function open(path, options) {
      const peer = await connect(url, options, path);
      peers.add(peer);
      return peer;
    }

    async function startHost(name) {
      const directory = join(root, name);
      await mkdir(directory, { recursive: true });
      let register;
      const ready = new Promise((resolve) => {
        register = resolve;
      });
      const token = randomBytes(32).toString("base64url");
      const nativeFolderToken = randomBytes(32).toString("base64url");
      const server = await startServer({
        port: 0,
        databasePath: join(directory, "desktop.sqlite"),
        personalDirectory: directory,
        projectBrowseRoots: [directory],
        dev: { origin: "http://localhost:5173", token },
        nativeFolderToken,
        hostActions: { pickFolder: async () => null },
        relay: { name, url, onRegistered: register },
      });
      actors.add(server);
      const local = await connect(server.url);
      peers.add(local);
      assert.deepEqual(await call(local, "system.initialize", { token, nativeFolderToken }), { nativeFolders: true });
      return { directory, server, id: await ready, local };
    }

    async function call(peer, method, params) {
      const response = await peer.request(method, params);
      assert.ok("result" in response, JSON.stringify(response));
      return response.result;
    }

    async function pair(id, code = registry.issuePairing(id)?.code, userAgent = "Mozilla/5.0 (Macintosh)") {
      assert.ok(code);
      const peer = await open("/pair", { headers: { "User-Agent": userAgent } });
      const paired = await call(peer, "relay.pair", { code });
      assert.equal(paired.serverId, id);
      const retry = await open("/pair");
      assert.equal((await retry.request("relay.pair", { code })).error.code, BusinessErrorCode.Unauthorized);
      return paired.token;
    }

    async function client(serverId, token) {
      const peer = await open(relaySocketUrl(url, "client", serverId));
      const response = await peer.request("system.initialize", { token });
      return { peer, response };
    }

    const anonymousAgent = await open("/agent");
    assert.equal((await anonymousAgent.request("relay.issuePairing")).error.code, JsonRpcErrorCode.InvalidRequest);
    const inviteAgent = await open("/agent");
    const agent = await call(inviteAgent, "relay.register", {
      name: "inviting host",
      agentToken: randomBytes(32).toString("base64url"),
      enrollmentToken: randomBytes(32).toString("base64url"), // An older host can still connect.
    });
    assert.equal(agent.issuePairing, true);
    const invitation = await call(inviteAgent, "relay.issuePairing", {});
    assert.ok(invitation.expiresAt > Date.now());
    await pair(agent.serverId, invitation.code);

    const [a, b] = await Promise.all([startHost("a"), startHost("b")]);
    assert.notEqual(a.id, b.id);
    const [tokenA, tokenDesktop, tokenB] = await Promise.all([
      pair(a.id, undefined, "Mozilla/5.0 (Linux; Android 16)"),
      pair(a.id),
      pair(b.id),
    ]);
    const unauthenticated = await open(`/client?serverId=${a.id}`);
    assert.equal((await unauthenticated.request("projects.list")).error.code, JsonRpcErrorCode.InvalidRequest);
    await assert.rejects(open(`/client?serverId=${a.id}&token=invalid`), {
      message: "Unexpected server response: 404",
    });
    const randomDevice = await client(a.id, randomBytes(32).toString("base64url"));
    assert.equal(randomDevice.response.error.code, BusinessErrorCode.Unauthorized);
    const wrongHost = await client(a.id, tokenB);
    assert.equal(wrongHost.response.error.code, BusinessErrorCode.Unauthorized);
    const [phone, desktop, other] = await Promise.all([
      client(a.id, tokenA),
      client(a.id, tokenDesktop),
      client(b.id, tokenB),
    ]);
    for (const { response } of [phone, desktop, other])
      assert.deepEqual(response.result, { nativeFolders: false });
    const deviceList = await call(a.local, "mobilePairing.devices");
    assert.deepEqual(new Set(deviceList.map(({ platform }) => platform)), new Set(["Mac", "Android"]));
    assert.ok(deviceList.every(({ connected, pairedAt }) => connected && pairedAt > 0));
    const pairedPhone = deviceList.find(({ platform }) => platform === "Android");
    assert.ok(pairedPhone);
    const revokePhone = { deviceId: pairedPhone.id };
    assert.equal((await phone.peer.request("mobilePairing.devices")).error.code, BusinessErrorCode.Unauthorized);
    assert.equal(
      (await phone.peer.request("mobilePairing.revokeDevice", revokePhone)).error.code,
      BusinessErrorCode.Unauthorized,
    );
    await call(b.local, "mobilePairing.revokeDevice", revokePhone);
    assert.deepEqual((await call(a.local, "mobilePairing.devices")).find(({ id }) => id === pairedPhone.id), pairedPhone);
    assert.equal((await phone.peer.request("folders.pick")).error.code, BusinessErrorCode.Unavailable);
    assert.equal((await phone.peer.request("mobilePairing.status")).error.code, BusinessErrorCode.Unauthorized);
    assert.equal((await phone.peer.request("mobilePairing.setup")).error.code, BusinessErrorCode.Unauthorized);
    assert.equal((await phone.peer.request("mobilePairing.connect", {
      relayUrl: "wss://relay.example.com/",
      webUrl: "https://pi.example.com/",
    })).error.code, BusinessErrorCode.Unauthorized);
    assert.equal((await phone.peer.request("mobilePairing.create", {
      webUrl: "https://pi.example.com/",
    })).error.code, BusinessErrorCode.Unauthorized);
    assert.deepEqual(await call(phone.peer, "folders.roots", {}), [{ root: 0, name: "a", path: a.directory }]);
    assert.deepEqual(await call(other.peer, "folders.roots", {}), [{ root: 0, name: "b", path: b.directory }]);
    assert.equal((await call(phone.peer, "folders.list", { root: 0, segments: [] })).path, a.directory);
    assert.ok((await call(phone.peer, "models.list")).some(({ provider, id }) =>
      provider === fixtureModel.provider && id === fixtureModel.id));
    assert.equal((await phone.peer.request("models.providers")).error.code, BusinessErrorCode.Unauthorized);
    assert.equal((await phone.peer.request("models.auth.start", {
      id: "bc80ed68-2d75-4ca6-a7b8-b5c6ea49538a", provider: "openai", type: "oauth",
    })).error.code, BusinessErrorCode.Unauthorized);
    assert.equal((await phone.peer.request("models.saveProvider", {
      action: "add", id: "relay-fixture", name: "Relay fixture", revision: "a".repeat(64),
      baseUrl: "http://127.0.0.1:2000/v1", api: "openai-completions",
      models: [{ id: "fixture", name: "" }],
    })).error.code, BusinessErrorCode.Unauthorized);
    const [projectA, projectB] = await Promise.all([
      call(desktop.peer, "projects.create", { name: "Project A", path: a.directory }),
      call(other.peer, "projects.create", { name: "Project B", path: b.directory }),
    ]);
    assert.deepEqual(await call(phone.peer, "projects.list"), [projectA]);
    assert.deepEqual(await call(other.peer, "projects.list"), [projectB]);

    const thread = await call(phone.peer, "threads.create", { projectId: projectA.id });
    await call(phone.peer, "chat.send", { threadId: thread.id, text: "keep streaming", model: fixtureModel });
    await phone.peer.waitFrame(
      (frame) => frame.method === "chat.delta" && frame.params.threadId === thread.id,
    );
    await desktop.peer.waitFrame(
      (frame) => frame.method === "chat.delta" && frame.params.threadId === thread.id,
    );
    assert.equal(
      other.peer.frames.some((frame) => frame.method?.startsWith("chat.")),
      false,
    );
    await phone.peer.close();
    const reconnected = await client(a.id, tokenA);
    assert.equal(
      (await call(reconnected.peer, "threads.messages", { threadId: thread.id })).at(-1).status,
      "streaming",
    );
    await call(reconnected.peer, "chat.stop", { threadId: thread.id });
    const finished = await desktop.peer.waitFrame(
      (frame) => frame.method === "chat.finished" && frame.params.threadId === thread.id,
    );
    assert.equal(finished.params.message.status, "stopped");

    const port = relay.port;
    const disconnected = once(desktop.peer.socket, "close");
    await relay.close();
    await disconnected;
    relay = await startRelay({ port, databasePath });
    let resumed;
    for (let i = 0; i < 30; i++) {
      resumed = await client(a.id, tokenA);
      if ("result" in resumed.response) break;
      assert.equal(resumed.response.error.code, BusinessErrorCode.Unavailable);
      await delay(100);
    }
    assert.ok("result" in resumed.response);
    assert.equal(
      (await call(resumed.peer, "threads.messages", { threadId: thread.id })).at(-1).status,
      "stopped",
    );

    await a.server.close();
    const restarted = await startHost("a");
    assert.equal(restarted.id, a.id);
    const retained = await client(a.id, tokenA);
    assert.equal(
      (await call(retained.peer, "threads.messages", { threadId: thread.id })).at(-1).status,
      "stopped",
    );
    const copied = await client(a.id, tokenA);
    const retainedDesktop = await client(a.id, tokenDesktop);
    const phoneClosed = once(retained.peer.socket, "close");
    const copiedClosed = once(copied.peer.socket, "close");
    await call(restarted.local, "mobilePairing.revokeDevice", revokePhone);
    assert.equal((await phoneClosed)[0], relayDeviceRevokedCloseCode);
    assert.equal((await copiedClosed)[0], relayDeviceRevokedCloseCode);
    assert.equal((await client(a.id, tokenA)).response.error.code, BusinessErrorCode.Unauthorized);
    assert.deepEqual(await call(retainedDesktop.peer, "projects.list"), [projectA]);
    assert.deepEqual(
      (await call(restarted.local, "mobilePairing.devices")).map(({ platform }) => platform),
      ["Mac"],
    );
    const replacement = await pair(a.id, undefined, "Mozilla/5.0 (Linux; Android 16)");
    assert.notEqual(replacement, tokenA);
    assert.deepEqual((await client(a.id, replacement)).response.result, { nativeFolders: false });
  },
);

test("existing device credentials survive the relay registry migration", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "pi-relay-registry-"));
  let registry;
  t.after(async () => {
    registry?.close();
    await rm(root, { recursive: true, force: true });
  });
  const databasePath = join(root, "relay.sqlite");
  const db = new DatabaseSync(databasePath);
  const serverId = randomUUID();
  const token = randomBytes(32).toString("base64url");
  db.exec(`
    CREATE TABLE relay_hosts (id TEXT PRIMARY KEY, name TEXT NOT NULL, agent_hash TEXT NOT NULL UNIQUE);
    CREATE TABLE relay_devices (
      token_hash TEXT PRIMARY KEY,
      server_id TEXT NOT NULL REFERENCES relay_hosts(id) ON DELETE CASCADE
    );
  `);
  db.prepare("INSERT INTO relay_hosts VALUES (?, ?, ?)").run(serverId, "existing host", "fixture");
  db.prepare("INSERT INTO relay_devices VALUES (?, ?)").run(createHash("sha256").update(token).digest("hex"), serverId);
  db.close();

  registry = new RelayRegistry(databasePath);
  const id = registry.authenticateDevice(serverId, token);
  assert.match(id, /^[a-f0-9]{32}$/);
  assert.deepEqual(registry.listDevices(serverId).map((row) => ({ ...row })), [{ id, platform: null, pairedAt: null }]);
  registry.close();
  registry = new RelayRegistry(databasePath);
  assert.equal(registry.authenticateDevice(serverId, token), id);
  registry.revokeDevice(serverId, id);
  assert.equal(registry.authenticateDevice(serverId, token), undefined);
});
