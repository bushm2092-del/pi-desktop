import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, realpath, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { connect } from "./support/peer.mjs";

test("catalog merges site counts and falls back to npm when Pi is unavailable", async (t) => {
  const { PackageService } = await import("@pi-desktop/core");
  const service = new PackageService();
  const pkg = { name: "pi-sample", description: "Sample", keywords: ["pi-package"], version: "1.0.0" };
  t.mock.method(globalThis, "fetch", async (input) => {
    const url = new URL(input);
    if (url.hostname === "pi.dev")
      return url.search
        ? new Response("", { status: 403 })
        : new Response(
            '<article data-package-name="pi-sample" data-package-types="extension skill" data-package-date="1700000000000" data-package-downloads="85"><p class="packages-desc">Sample</p></article>',
          );
    assert.equal(url.hostname, "registry.npmjs.org");
    return Response.json({
      objects: [{ package: pkg, downloads: { monthly: 60 } }, { package: { ...pkg, name: "not-pi", keywords: [] } }],
      total: 2,
    });
  });
  const all = await service.catalog({ query: "", page: 0 });
  assert.equal(all.items.length, 1);
  assert.deepEqual(all.items[0].kinds, ["extension", "skill"]);
  assert.equal(all.items[0].monthly, 85);
  assert.equal(all.items[0].version, "1.0.0");
  const filtered = await service.catalog({ query: "sample", page: 0 });
  assert.equal(filtered.items[0].origin, "npm");
  assert.equal(filtered.items[0].monthly, 60);
});

test("Pi manages real npm packages in isolated global and trusted project scopes", { timeout: 60000 }, async (t) => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "pi-package-test-")));
  const agent = join(root, "agent"),
    project = join(root, "project"),
    pkg = join(root, "package");
  for (const dir of [agent, project, pkg]) await mkdir(dir);
  const name = "pi-marketplace-test";
  const versions = {};
  const registry = createServer((req, res) => {
    if (req.url === "/" + name) {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ name, "dist-tags": { latest: Object.keys(versions).at(-1) }, versions }));
    } else if (req.url?.endsWith(".tgz"))
      readFile(join(pkg, req.url.slice(1))).then(
        (data) => res.end(data),
        () => {
          res.writeHead(404);
          res.end();
        },
      );
    else {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve) => registry.listen(0, "127.0.0.1", resolve));
  t.after(async () => {
    registry.closeAllConnections();
    registry.close();
    await rm(root, { recursive: true, force: true });
  });
  const base = "http://127.0.0.1:" + registry.address().port;
  process.env.PI_CODING_AGENT_DIR = agent;
  process.env.PI_CODING_AGENT_SESSION_DIR = join(root, "sessions");
  process.env.npm_config_cache = join(root, "cache");
  process.env.npm_config_registry = base;
  process.env.npm_config_fetch_retries = "0";
  process.env.npm_config_ignore_scripts = "true";
  const publish = async (version) => {
    const manifest = { name, version, pi: { extensions: ["./index.js"] }, files: ["index.js"] };
    await writeFile(join(pkg, "package.json"), JSON.stringify(manifest));
    await writeFile(join(pkg, "index.js"), "module.exports = function(pi) {}");
    await promisify(execFile)(process.platform === "win32" ? "npm.cmd" : "npm", ["pack", "--offline", "--silent"], {
      cwd: pkg,
    });
    versions[version] = { ...manifest, dist: { tarball: base + "/" + name + "-" + version + ".tgz" } };
  };
  await publish("1.0.0");
  const { startServer } = await import("../dist/server.js");
  const token = "packages";
  const server = await startServer({
    port: 0,
    databasePath: join(root, "db"),
    dev: { token, origin: "http://localhost:5173" },
  });
  const peer = await connect(server.url);
  t.after(async () => {
    await peer.close();
    await server.close();
  });
  const call = async (method, params) => {
    const reply = await peer.request(method, params);
    assert.ok("result" in reply, JSON.stringify(reply.error));
    return reply.result;
  };
  await call("system.initialize", { token });
  const { id: projectId } = await call("projects.create", { path: project, name: "Project" });
  const change = (scope, action) => ({ name, scope, action, projectId: scope === "project" ? projectId : null });
  const list = async (check = false) => (await call("packages.installed", { projectId, check })).items;
  assert.equal(
    (await peer.request("packages.change", { ...change("user", "install"), name: "../bad" })).error.code,
    -32602,
  );
  assert.equal(
    (await peer.request("packages.change", change("project", "install"))).error.data.issue,
    "projectResourceUntrusted",
  );
  await call("packages.change", change("user", "install"));
  assert.equal((await list())[0].version, "1.0.0");
  await call("projects.trust", { projectId, trusted: true });
  await call("packages.change", change("project", "install"));
  assert.equal((await list()).length, 2);
  await publish("1.1.0");
  assert.deepEqual(
    (await list(true)).map((p) => p.update),
    [true, true],
  );
  await call("packages.change", change("project", "update"));
  assert.deepEqual(
    (await list()).map((p) => p.version),
    ["1.0.0", "1.1.0"],
  );
  await call("packages.change", change("project", "remove"));
  await call("packages.change", change("user", "remove"));
  assert.deepEqual(await list(), []);
  assert.equal(peer.frames.filter((f) => f.method === "packages.changed").length, 5);
});
