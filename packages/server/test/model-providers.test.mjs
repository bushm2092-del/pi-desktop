import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { connect } from "./support/peer.mjs";
import { fixtureModel, startProvider } from "./support/provider.mjs";

async function workspace(t) {
  const root = await realpath(await mkdtemp(join(tmpdir(), "pi-desktop-models-")));
  const agentDir = join(root, "agent");
  const configPath = join(agentDir, "models.json");
  const previous = process.env.PI_CODING_AGENT_DIR;
  process.env.PI_CODING_AGENT_DIR = agentDir;
  const originalOffline = process.env.PI_OFFLINE;
  const originalCallback = process.env.PI_OAUTH_CALLBACK_HOST;
  delete process.env.PI_OFFLINE;
  delete process.env.PI_OAUTH_CALLBACK_HOST;
  const fixture = await startProvider(agentDir);
  const { startServer } = await import("../dist/server.js");
  const peers = new Set();
  const webRoot = join(root, "web");
  await mkdir(webRoot);
  await writeFile(join(webRoot, "index.html"), "<!doctype html><head></head>");
  const opened = [];
  const launch = () =>
    startServer({
      port: 0,
      databasePath: join(root, "workspace.sqlite"),
      personalDirectory: root,
      webRoot,
      hostActions: { openModelLogin: async (url) => opened.push(url) },
    });
  let server = await launch();
  t.after(async () => {
    await Promise.all([...peers].map((peer) => peer.close()));
    await server.close();
    await fixture.close();
    if (previous === undefined) delete process.env.PI_CODING_AGENT_DIR;
    else process.env.PI_CODING_AGENT_DIR = previous;
    if (originalOffline === undefined) delete process.env.PI_OFFLINE;
    else process.env.PI_OFFLINE = originalOffline;
    if (originalCallback === undefined) delete process.env.PI_OAUTH_CALLBACK_HOST;
    else process.env.PI_OAUTH_CALLBACK_HOST = originalCallback;
    await rm(root, { recursive: true, force: true });
  });
  async function peer(initialize = true) {
    const client = await connect(server.url);
    peers.add(client);
    if (initialize) {
      const { token } = /name="pi-rpc-token" content="(?<token>[^"]+)"/.exec(
        await (await fetch(server.url)).text(),
      ).groups;
      assert.ok((await client.request("system.initialize", { token })).result);
    }
    return client;
  }
  return {
    peer,
    fixture,
    agentDir,
    configPath,
    opened,
    async restart() {
      await Promise.all([...peers].map((peer) => peer.close()));
      await server.close();
      server = await launch();
    },
  };
}

function requests(peer) {
  return async (method, params = {}) => {
    const response = await peer.request(method, params);
    assert.ok("result" in response, JSON.stringify(response));
    return response.result;
  };
}

test("built-in providers expose Pi authentication and persist or reset model overrides", async (t) => {
  const { peer, configPath, agentDir } = await workspace(t);
  const call = requests(await peer());
  const settings = await call("models.providers");
  const methods = (id) => settings.builtins.find((provider) => provider.id === id).methods;
  assert.deepEqual(
    methods("deepseek").map(({ type }) => type),
    ["api_key"],
  );
  assert.ok(methods("openai").some(({ type, interactive }) => type === "api_key" && interactive));
  assert.ok(methods("openai").some(({ type, interactive }) => type === "oauth" && interactive));
  assert.ok(methods("openrouter").some(({ type, interactive }) => type === "oauth" && interactive));
  assert.equal(methods("deepseek")[0].inline, true);
  assert.equal(methods("amazon-bedrock")[0].inline, false);

  const apiKey = "test-key-" + randomUUID();
  await assert.rejects(
    call("models.auth.saveKey", { provider: "amazon-bedrock", apiKey }),
    /modelAuthUnavailable/,
  );
  await call("models.auth.saveKey", { provider: "deepseek", apiKey });
  const credentials = JSON.parse(await readFile(join(agentDir, "auth.json"), "utf8"));
  assert.equal(credentials.deepseek.key, apiKey);
  assert.ok(!JSON.stringify(await call("models.providers")).includes(apiKey));

  const initial = await call("models.builtinProviderSettings", { id: "deepseek" });
  const id = initial.models[0].id;
  const input = {
    id: "deepseek",
    revision: initial.revision,
    baseUrl: "https://example.test/llm/v1",
    restoreDefaults: false,
    models: [{ id, name: "Local label", configuration: { contextWindow: 1_000_000, maxTokens: 16384 } }],
  };
  const fixture = JSON.parse(await readFile(configPath, "utf8"));
  await call("models.saveBuiltinProvider", input);
  await assert.rejects(call("models.saveBuiltinProvider", input), /modelsConfigChanged/);
  const saved = await call("models.builtinProviderSettings", { id: "deepseek" });
  assert.equal(saved.baseUrl, input.baseUrl);
  assert.equal(saved.models[0].name, "Local label");
  assert.equal(saved.models[0].configuration.contextWindow, 1_000_000);

  const current = JSON.parse(await readFile(configPath, "utf8"));
  current.providers.deepseek.modelOverrides[id].cost = { input: 0 };
  await writeFile(configPath, JSON.stringify(current));
  const refreshed = await call("models.builtinProviderSettings", { id: "deepseek" });
  await call("models.saveBuiltinProvider", {
    id: "deepseek",
    revision: refreshed.revision,
    restoreDefaults: true,
    models: [],
  });
  const after = JSON.parse(await readFile(configPath, "utf8"));
  assert.deepEqual(after.providers[fixtureModel.provider], fixture.providers[fixtureModel.provider]);
  assert.deepEqual(after.providers.deepseek.modelOverrides[id], { cost: { input: 0 } });
  const reset = await call("models.builtinProviderSettings", { id: "deepseek" });
  assert.equal(reset.models[0].name, initial.models[0].name);
  assert.equal(reset.models[0].configuration.contextWindow, initial.models[0].configuration.contextWindow);
});

test(
  "custom model discovery and advanced settings use the real endpoint and Pi runtime",
  { timeout: 30_000 },
  async (t) => {
    const { peer, configPath } = await workspace(t);
    const client = await peer();
    const call = requests(client);
    const observed = [];
    const upstream = createServer((request, response) => {
      observed.push({ path: request.url, headers: request.headers });
      if (request.url === "/redirect/models") {
        response.writeHead(302, { location: "/unexpected/models" }).end();
        return;
      }
      if (request.url === "/v1beta/models?pageSize=512") {
        response.end(
          JSON.stringify({
            models: [
              {
                name: "models/gemini-chat",
                inputTokenLimit: 1000000,
                outputTokenLimit: 8192,
                supportedGenerationMethods: ["generateContent"],
              },
              { name: "models/embedding", supportedGenerationMethods: ["embedContent"] },
            ],
          }),
        );
        return;
      }
      response.end(
        JSON.stringify({
          data: [
            { id: "first", display_name: "First", context_length: 128000 },
            {
              id: "second",
              max_output_tokens: 16384,
              architecture: { input_modalities: ["text", "image", "audio"] },
            },
            { id: "first", name: "Duplicate" },
          ],
        }),
      );
    });
    upstream.listen(0, "127.0.0.1");
    await once(upstream, "listening");
    t.after(() => {
      upstream.closeAllConnections();
      upstream.close();
    });
    const origin = `http://127.0.0.1:${upstream.address().port}`;
    const request = {
      baseUrl: `${origin}/gateway/v1`,
      api: "openai-completions",
      apiKey: "fixture-discovery-key",
    };
    const unauthenticated = await peer(false);
    assert.equal((await unauthenticated.request("models.discover", request)).error.code, -32004);
    const discovered = await call("models.discover", request);
    assert.deepEqual(discovered, [
      { id: "first", name: "First", contextWindow: 128000 },
      { id: "second", name: "second", maxTokens: 16384, input: ["text", "image"] },
    ]);
    assert.equal(observed.at(-1).path, "/gateway/v1/models");
    assert.equal(observed.at(-1).headers.authorization, "Bearer fixture-discovery-key");
    await call("models.discover", { ...request, api: "anthropic-messages" });
    assert.equal(observed.at(-1).path, "/gateway/v1/models?limit=512");
    assert.equal(observed.at(-1).headers["x-api-key"], request.apiKey);
    assert.equal(observed.at(-1).headers["anthropic-version"], "2023-06-01");
    const gemini = await call("models.discover", {
      ...request,
      baseUrl: `${origin}/v1beta`,
      api: "google-generative-ai",
    });
    assert.deepEqual(
      gemini.map(({ id, contextWindow }) => [id, contextWindow]),
      [["gemini-chat", 1_000_000]],
    );
    assert.equal(observed.at(-1).headers["x-goog-api-key"], request.apiKey);
    await assert.rejects(
      call("models.discover", { ...request, baseUrl: `${origin}/redirect` }),
      /modelDiscoveryFailed/,
    );
    assert.equal(observed.at(-1).path, "/redirect/models");

    const defaults = await call("models.providers");
    const id = "advanced-fixture";
    const configuration = {
      contextWindow: 1_000_000,
      maxTokens: 128_000,
      input: ["text", "image"],
      reasoning: true,
      thinkingLevelMap: { minimal: null, low: "fast", high: "strong", xhigh: "extra" },
    };
    const stored = { ...request, id, name: "Advanced fixture" };
    await call("models.saveProvider", {
      ...stored,
      action: "add",
      revision: defaults.revision,
      models: [
        { id: "first", name: "First" },
        { id: "second", name: "Second", configuration },
      ],
    });
    const settings = await call("models.providers");
    const saved = settings.custom.find((provider) => provider.id === id);
    assert.deepEqual(saved.config.models[1].configuration, configuration);

    const authProbe = {
      baseUrl: request.baseUrl,
      api: request.api,
      savedProvider: { id, revision: settings.revision },
    };
    await call("models.discover", authProbe);
    assert.equal(observed.at(-1).headers.authorization, "Bearer fixture-discovery-key");
    await call("models.discover", { ...authProbe, baseUrl: `${origin}/different` });
    assert.equal(observed.at(-1).headers.authorization, undefined);
    await call("models.discover", { ...authProbe, api: "openai-responses" });
    assert.equal(observed.at(-1).headers.authorization, undefined);

    await call("models.saveProvider", {
      ...stored,
      action: "edit",
      revision: settings.revision,
      models: [
        { id: "second", previousId: "second", name: "Second", configuration },
        { id: "first", previousId: "first", name: "First" },
      ],
    });
    const raw = JSON.parse(await readFile(configPath, "utf8"));
    assert.deepEqual(
      raw.providers[id].models.map(({ id }) => id),
      ["second", "first"],
    );
    assert.deepEqual(raw.providers[id].models[0].thinkingLevelMap, configuration.thinkingLevelMap);
    const { createModelRuntime } = await import("../../core/dist/chat/models.js");
    const model = (await createModelRuntime()).getModel(id, "second");
    assert.equal(model.contextWindow, 1_000_000);
    assert.equal(model.maxTokens, 128_000);
    assert.deepEqual(model.input, ["text", "image"]);
    assert.deepEqual(model.thinkingLevelMap, configuration.thinkingLevelMap);
    const selection = (await call("models.list")).find(
      (model) => model.provider === id && model.id === "second",
    );
    assert.deepEqual(selection.thinkingLevels, ["off", "low", "medium", "high", "xhigh"]);
  },
);

test(
  "provider settings preserve Pi's config, check conflicts, and update the live and restarted model catalog",
  { timeout: 30_000 },
  async (t) => {
    const workspaceFixture = await workspace(t);
    const { configPath, fixture } = workspaceFixture;
    const peer = await workspaceFixture.peer();
    const call = requests(peer);
    const initial = JSON.parse(await readFile(configPath, "utf8"));
    const fixtureEntry = initial.providers[fixtureModel.provider];
    fixtureEntry.models[0].desktopIndependent = { limit: 42 };
    fixtureEntry.models.push({ id: "old-model" });
    initial.cliExtensionData = { saved: true };
    await writeFile(configPath, "// Pi CLI notes\n" + JSON.stringify(initial, null, 2) + "\n");
    const settings = await call("models.providers");
    assert.equal(settings.configValid, true);
    assert.ok(
      settings.builtins.find(({ id }) => id === "openai").methods.some(({ subscription }) => subscription),
    );
    const configuredProvider = settings.custom.find(({ id }) => id === fixtureModel.provider);
    assert.equal(configuredProvider.authSource, "models_json_key");
    assert.equal(configuredProvider.hasConfigKey, true);
    assert.equal(JSON.stringify(settings).includes(fixtureEntry.apiKey), false);
    const configuration = {
      action: "edit",
      id: fixtureModel.provider,
      revision: settings.revision,
      name: "Development gateway",
      baseUrl: fixtureEntry.baseUrl,
      api: "openai-completions",
      models: [
        { id: "renamed-model", name: "New model label", previousId: fixtureModel.id },
        { id: "additional", name: "" },
      ],
    };
    const unauthorized = await workspaceFixture.peer(false);
    assert.equal((await unauthorized.request("models.saveProvider", configuration)).error.code, -32004);
    await unauthorized.close();
    const duplicate = await peer.request("models.saveProvider", {
      ...configuration,
      models: [...configuration.models, { id: "additional", name: "Duplicate" }],
    });
    assert.equal(duplicate.error.code, -32602);
    const before = peer.frames.length;
    await call("models.saveProvider", configuration);
    await peer.waitFrame((frame) => frame.method === "models.changed", before);
    assert.equal(
      (await peer.request("models.saveProvider", configuration)).error.data.issue,
      "modelsConfigChanged",
    );
    const saved = await readFile(configPath, "utf8");
    assert.ok(saved.startsWith("// Pi CLI notes\n"));
    const updated = JSON.parse(saved.slice(saved.indexOf("\n")));
    assert.deepEqual(updated.cliExtensionData, initial.cliExtensionData);
    assert.equal(updated.providers[fixtureModel.provider].apiKey, fixtureEntry.apiKey);
    assert.deepEqual(updated.providers[fixtureModel.provider].models, [
      { ...fixtureEntry.models[0], id: "renamed-model", name: "New model label" },
      { id: "additional" },
    ]);
    const current = await call("models.providers");
    const literal = "!" + "fixture-$PATH";
    const create = {
      action: "add",
      id: "compatible-local",
      name: "Local endpoint",
      revision: current.revision,
      baseUrl: fixtureEntry.baseUrl,
      api: "openai-completions",
      apiKey: literal,
      models: [{ id: "compatible-chat", name: "Local chat" }],
    };
    const attempts = await Promise.all([
      peer.request("models.saveProvider", create),
      peer.request("models.saveProvider", { ...create, id: "concurrent-local" }),
    ]);
    assert.equal(attempts.filter((response) => "result" in response).length, 1);
    assert.equal(attempts.find((response) => "error" in response).error.data.issue, "modelsConfigChanged");
    const id = "result" in attempts[0] ? create.id : "concurrent-local";
    const selected = { provider: id, id: "compatible-chat" };
    assert.ok((await call("models.list")).some((model) => model.provider === id && model.id === selected.id));
    const { createModelRuntime } = await import("../../core/dist/chat/models.js");
    assert.equal((await (await createModelRuntime()).getAuth(id)).auth.apiKey, literal);
    const thread = await call("threads.create", { projectId: null });
    const sent = await call("chat.send", {
      threadId: thread.id,
      text: "connect using the saved endpoint",
      model: selected,
    });
    const finished = await peer.waitFrame(
      (frame) => frame.method === "chat.finished" && frame.params.threadId === thread.id,
    );
    assert.equal(finished.params.message.id, sent.assistantMessage.id);
    assert.equal(fixture.requests.at(-1).model, selected.id);
    await workspaceFixture.restart();
    const restartedPeer = await workspaceFixture.peer();
    const restarted = requests(restartedPeer);
    assert.ok(
      (await restarted("models.list")).some((model) => model.provider === id && model.id === selected.id),
    );
    const removable = await restarted("models.providers");
    await assert.rejects(
      restarted("models.removeProvider", { id: "deepseek", revision: removable.revision }),
      /modelProviderReadOnly/,
    );
    await assert.rejects(
      restarted("models.removeProvider", { id, revision: create.revision }),
      /modelsConfigChanged/,
    );
    const beforeRemoval = restartedPeer.frames.length;
    await restarted("models.removeProvider", { id, revision: removable.revision });
    await restartedPeer.waitFrame((frame) => frame.method === "models.changed", beforeRemoval);
    assert.ok(!(await restarted("models.providers")).custom.some((provider) => provider.id === id));
    assert.ok(!(await restarted("models.list")).some((model) => model.provider === id));
    const afterRemoval = await readFile(configPath, "utf8");
    assert.ok(afterRemoval.startsWith("// Pi CLI notes\n"));
    assert.deepEqual(JSON.parse(afterRemoval.slice(afterRemoval.indexOf("\n"))), updated);

    const broken = '{"providers": false}';
    await writeFile(configPath, broken);
    const invalid = await restarted("models.providers");
    assert.equal(invalid.configValid, false);
    await assert.rejects(
      restarted("models.saveProvider", { ...create, revision: invalid.revision }),
      /modelsConfigInvalid/,
    );
    assert.equal(await readFile(configPath, "utf8"), broken);
    const ambiguous = '{"providers": {}, "providers": {}}';
    await writeFile(configPath, ambiguous);
    const unsafe = await restarted("models.providers");
    assert.equal(unsafe.configValid, false);
    await assert.rejects(
      restarted("models.saveProvider", { ...create, revision: unsafe.revision }),
      /modelsConfigInvalid/,
    );
    assert.equal(await readFile(configPath, "utf8"), ambiguous);
  },
);

test(
  "provider authentication uses Pi credentials and keeps interactive authorizations scoped to their connection",
  { timeout: 30_000 },
  async (t) => {
    const { peer, agentDir, opened } = await workspace(t);
    const fetch = globalThis.fetch;
    let approveDevice = false;
    const account = Buffer.from(
      JSON.stringify({ "https://api.openai.com/auth": { chatgpt_account_id: "fixture-account" } }),
    ).toString("base64url");
    const access = `fixture.${account}.signature`;
    const refresh = "fixture-refresh-" + randomUUID();
    t.mock.method(globalThis, "fetch", async (url, input) => {
      if (String(url).endsWith("/deviceauth/usercode")) {
        return Response.json({ device_auth_id: "fixture", user_code: "DEMO-CODE", interval: 2 });
      }
      if (String(url).endsWith("/deviceauth/token")) {
        return approveDevice
          ? Response.json({ authorization_code: "fixture-code", code_verifier: "fixture-verifier" })
          : new Response("", { status: 403 });
      }
      if (String(url).endsWith("/oauth/token")) {
        return Response.json(
          Object.fromEntries([
            ["access_token", access],
            ["refresh_token", refresh],
            ["expires_in", 3600],
          ]),
        );
      }
      assert.equal(new URL(url).hostname, "127.0.0.1");
      return fetch(url, input);
    });
    const owner = await peer();
    const other = await peer();
    const call = requests(owner);
    const wait = async (id, predicate) => {
      for (let index = 0; index < 200; index++) {
        const status = await call("models.auth.status", { id });
        if (predicate(status)) return status;
        await delay(25);
      }
      assert.fail("Authentication did not reach the expected step");
    };

    const apiKey = "fixture-auth-" + randomUUID();
    const keyAttempt = randomUUID();
    await call("models.auth.start", { id: keyAttempt, provider: "openai", type: "api_key" });
    const entry = await wait(keyAttempt, ({ prompt }) => prompt?.type === "secret");
    assert.equal(
      (await other.request("models.auth.status", { id: keyAttempt })).error.data.issue,
      "modelAuthStepChanged",
    );
    await call("models.auth.answer", { id: keyAttempt, promptId: entry.prompt.id, value: apiKey });
    assert.equal((await wait(keyAttempt, ({ status }) => status !== "pending")).status, "succeeded");
    assert.ok((await readFile(join(agentDir, "auth.json"), "utf8")).includes(apiKey));
    assert.equal(
      (await call("models.providers")).builtins.find(({ id }) => id === "openai").stored,
      "api_key",
    );
    assert.equal(JSON.stringify(owner.frames).includes(apiKey), false);
    assert.equal(JSON.stringify(other.frames).includes(apiKey), false);
    await call("models.auth.logout", { provider: "openai", type: "api_key" });
    assert.equal(
      (await call("models.providers")).builtins.find(({ id }) => id === "openai").stored,
      undefined,
    );

    const deviceAttempt = randomUUID();
    await call("models.auth.start", { id: deviceAttempt, provider: "openai-codex", type: "oauth" });
    const choice = (await wait(deviceAttempt, ({ prompt }) => prompt?.type === "select")).prompt;
    await call("models.auth.answer", { id: deviceAttempt, promptId: choice.id, value: "device_code" });
    const device = (await wait(deviceAttempt, ({ challenge }) => challenge?.type === "device_code"))
      .challenge;
    assert.equal(device.userCode, "DEMO-CODE");
    assert.equal(
      (await other.request("models.auth.open", { id: deviceAttempt })).error.data.issue,
      "modelAuthStepChanged",
    );
    await call("models.auth.open", { id: deviceAttempt });
    assert.deepEqual(opened, [device.url]);
    await call("models.auth.cancel", { id: deviceAttempt });
    assert.equal((await wait(deviceAttempt, ({ status }) => status !== "pending")).status, "cancelled");

    const browserAttempt = randomUUID();
    await call("models.auth.start", { id: browserAttempt, provider: "openai-codex", type: "oauth" });
    const browserChoice = (await wait(browserAttempt, ({ prompt }) => prompt?.type === "select")).prompt;
    await call("models.auth.answer", { id: browserAttempt, promptId: browserChoice.id, value: "browser" });
    const browser = await wait(
      browserAttempt,
      ({ challenge, prompt }) => challenge?.type === "auth_url" && prompt?.type === "manual_code",
    );
    assert.equal(new URL(browser.challenge.url).protocol, "https:");
    await call("models.auth.answer", {
      id: browserAttempt,
      promptId: browser.prompt.id,
      value: "invalid-code#incorrect-state",
    });
    assert.equal((await wait(browserAttempt, ({ status }) => status !== "pending")).status, "failed");
    assert.equal(JSON.stringify(owner.frames).includes("incorrect-state"), false);

    const retry = randomUUID();
    await call("models.auth.start", { id: retry, provider: "openai-codex", type: "oauth" });
    await wait(retry, ({ prompt }) => prompt?.type === "select");
    await owner.close();
    const next = randomUUID();
    let started;
    for (let index = 0; index < 50; index++) {
      started = await other.request("models.auth.start", {
        id: next,
        provider: "openai-codex",
        type: "oauth",
      });
      if ("result" in started) break;
      assert.equal(started.error.data.issue, "modelAuthInProgress");
      await delay(25);
    }
    assert.ok("result" in started);
    const otherCall = requests(other);
    async function nextStatus(predicate) {
      for (let index = 0; index < 200; index++) {
        const status = await otherCall("models.auth.status", { id: next });
        if (predicate(status)) return status;
        await delay(25);
      }
      assert.fail("Retry did not reach the expected authentication step");
    }
    const retryChoice = (await nextStatus(({ prompt }) => prompt?.type === "select")).prompt;
    approveDevice = true;
    await otherCall("models.auth.answer", { id: next, promptId: retryChoice.id, value: "device_code" });
    assert.equal((await nextStatus(({ status }) => status !== "pending")).status, "succeeded");
    assert.ok((await readFile(join(agentDir, "auth.json"), "utf8")).includes(refresh));
    assert.equal(
      (await otherCall("models.providers")).builtins.find(({ id }) => id === "openai-codex").stored,
      "oauth",
    );
    assert.ok((await otherCall("models.list")).some(({ provider }) => provider === "openai-codex"));
    assert.equal(JSON.stringify(other.frames).includes(refresh), false);
    assert.equal(JSON.stringify(other.frames).includes(access), false);
    await otherCall("models.auth.logout", { provider: "openai-codex", type: "oauth" });

    async function oauthMethod() {
      const { builtins } = await otherCall("models.providers");
      return builtins.find(({ id }) => id === "openai-codex").methods.find(({ type }) => type === "oauth");
    }
    process.env.PI_OFFLINE = "1";
    assert.equal((await oauthMethod()).unavailableReason, "offline");
    delete process.env.PI_OFFLINE;
    process.env.PI_OAUTH_CALLBACK_HOST = "0.0.0.0";
    const restricted = await oauthMethod();
    assert.equal(restricted.interactive, false);
    assert.equal(restricted.unavailableReason, "callback_host");
  },
);

test("Radius search reuses the account login and configures the global MCP only on confirmation", async (t) => {
  const { peer, agentDir } = await workspace(t);
  const call = requests(await peer());
  const path = join(agentDir, "mcp.json");
  assert.deepEqual(await call("models.radiusSearch.status"), { enabled: false });
  await assert.rejects(call("models.radiusSearch.enable"), /modelAuthUnavailable/);
  await assert.rejects(readFile(path), { code: "ENOENT" });

  const token = randomUUID();
  await writeFile(join(agentDir, "auth.json"), JSON.stringify({
    radius: { type: "oauth", access: token, refresh: token, expires: Date.now() + 3600000 },
  }));
  const other = { command: "other-server" };
  await writeFile(path, JSON.stringify({ mcpServers: { radius: other } }));
  assert.deepEqual(await call("models.radiusSearch.enable"), { enabled: true });
  const saved = await readFile(path, "utf8");
  assert.ok(!saved.includes(token));
  const servers = JSON.parse(saved).mcpServers;
  assert.deepEqual(servers.radius, other);
  const radius = servers["radius-mcp"];
  assert.equal(radius.url, "https://radius.pi.dev/mcp");
  assert.deepEqual(radius.auth, { provider: "radius" });
  assert.equal(radius.exposure, "direct");
  assert.deepEqual(await call("models.radiusSearch.status"), { enabled: true });
  await call("models.radiusSearch.enable");
  assert.equal(await readFile(path, "utf8"), saved);

  await writeFile(path, JSON.stringify({ mcpServers: { account: { url: radius.url + "/", auth: radius.auth, enabled: false } } }));
  assert.deepEqual(await call("models.radiusSearch.status"), { enabled: false });
  await call("models.radiusSearch.enable");
  const updated = JSON.parse(await readFile(path, "utf8")).mcpServers;
  assert.deepEqual(Object.keys(updated), ["account"]);
  assert.equal(updated.account.enabled, true);
  assert.equal(updated.account.exposure, "direct");

  await writeFile(path, "{invalid");
  await assert.rejects(call("models.radiusSearch.enable"), /mcpConfigSaveFailed/);
  assert.equal(await readFile(path, "utf8"), "{invalid");
});

test("detects the active Radius organization's search setting without issuing a search", async (t) => {
  const { peer, agentDir } = await workspace(t);
  const call = requests(await peer());
  const token = randomUUID();
  await writeFile(join(agentDir, "auth.json"), JSON.stringify({
    radius: { type: "oauth", access: token, refresh: token, expires: Date.now() + 3600000 },
  }));
  let option = "disabled";
  let status = 200;
  const visited = [];
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (!String(url).startsWith("https://radius.pi.dev/")) return originalFetch(url, init);
    assert.equal(init.headers.Authorization, "Bearer " + token);
    assert.equal(init.method ?? "GET", "GET");
    const path = new URL(url).pathname;
    visited.push(path);
    if (path === "/v1/context") return Response.json({ ok: true, organization: { id: "org-1" } });
    assert.equal(path, "/v1/organizations/org-1/web-search");
    return Response.json({ ok: status === 200, option }, { status });
  });
  for (option of ["disabled", "parallel_free_fast", "parallel_zdr_fast", "parallel_zdr_advanced"]) {
    assert.deepEqual(await call("models.radiusSearch.check"), { status: option });
  }
  option = "unknown-future-tier";
  assert.deepEqual(await call("models.radiusSearch.check"), { status: "unavailable" });
  for (const [code, expected] of [[401, "sign_in_required"], [403, "forbidden"], [503, "unavailable"]]) {
    status = code;
    assert.deepEqual(await call("models.radiusSearch.check"), { status: expected });
  }
  assert.equal(visited.length, 16);
});
