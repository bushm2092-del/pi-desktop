import assert from "node:assert/strict";
import { once } from "node:events";
import { rmSync } from "node:fs";
import { mkdtemp, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { app, BrowserWindow, webContents } from "electron";
import { connect } from "../../../server/test/support/peer.mjs";
import { fixtureModel, startProvider } from "../../../server/test/support/provider.mjs";

const root = await mkdtemp(join(tmpdir(), "pi-browser-e2e-"));
app.setPath("userData", root);
process.env.PI_DESKTOP_DB = join(root, "workspace.sqlite");
process.env.PI_DESKTOP_CONFIG = join(root, "config.json");
process.env.PI_CODING_AGENT_DIR = join(root, "agent");
process.env.PI_CODING_AGENT_SESSION_DIR = join(root, "sessions");
await writeFile(
  process.env.PI_DESKTOP_CONFIG,
  JSON.stringify({ conversationWorkspaceRoot: join(root, "workspaces") }),
);

let step = 0;
const isReview = (body) => body.tools?.some((t) => t.function.name === "browser_layout");
const provider = await startProvider(
  process.env.PI_CODING_AGENT_DIR,
  (text, body) => {
    if (!isReview(body)) return;
    const previous = JSON.stringify(body.messages.at(-1));

    const action = (name, args = {}) => ({ name, args, afterTool: true, id: "review-" + step });
    switch (step++) {
      case 0:
        return action("browser_open_tab", { url: origin + "/a" });
      case 1:
        return action("browser_snapshot");
      case 2:
        return action("browser_layout", { target: previous.match(/ref=(@?\w+)/)?.[1] ?? "@1" });
      case 3:
        return action("browser_screenshot");
    }
  },
  undefined,
  (_, body) =>
    isReview(body)
      ? JSON.stringify({
          decision: "approved",
          summary: "Verified",
          evidence: "Fixture A",
          correction: "",
          risk: "low",
        })
      : undefined,
);
const site = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end("<!doctype html><title>Fixture A</title><button>Fixture A</button>");
});
site.listen(0, "127.0.0.1");
await once(site, "listening");
const origin = `http://127.0.0.1:${site.address().port}`;

async function until(read, description) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const value = await read();
    if (value) return value;
    await sleep(50);
  }
  throw new Error(`Timed out waiting for ${description}`);
}

async function verify() {
  let peer;
  try {
    await import("../../dist/main.js");
    const window = await until(
      () =>
        BrowserWindow.getAllWindows().find(
          (window) => window.isVisible() && window.webContents.getURL().startsWith("http"),
        ),
      "the desktop workspace",
    );
    const evaluate = (source) =>
      window.webContents.executeJavaScript(source).catch((error) => {
        throw new Error(source, { cause: error });
      });
    const [token, nativeFolderToken] = await until(async () => {
      const info = await evaluate(`[...document.querySelectorAll('meta')].map(m => [m.name,m.content])`);
      const workspace = info.find(([name]) => name === "pi-rpc-token")?.[1];
      return workspace && [workspace, await evaluate("window.piDesktopAppearance.nativeFolderToken")];
    }, "desktop RPC credentials");
    peer = await connect(window.webContents.getURL());
    async function rpc(method, params) {
      const response = await peer.request(method, params);
      assert.ok("result" in response, JSON.stringify(response));
      return response.result;
    }
    const session = await rpc("system.initialize", { token, nativeFolderToken });
    assert.equal(session.nativeFolders, true);

    const thread = await rpc("threads.create", {
      projectId: null,
      boardColumn: "todo",
      review: { mode: "auto", criteria: "Inspect the button" },
    });
    await rpc("workspace.update", { activeThreadId: thread.id });
    await rpc("chat.send", { threadId: thread.id, text: "Check " + origin + "/a", model: fixtureModel });
    const task = await until(async () => {
      const [row] = await rpc("threads.list", {});
      return !row.running && !["idle", "reviewing"].includes(row.review.phase) && row;
    }, "review verdict");
    assert.equal(task.review.phase, "approved");
    assert.equal(step, 5);
    const messages = provider.requests.at(-1).messages;
    const transcript = JSON.stringify(messages);
    assert.match(transcript, /Fixture A/);
    assert.ok(transcript.includes("padding") && transcript.includes("width"), "layout measured");
    assert.ok(transcript.includes("data:image/png;base64,"), "received screenshot");
    await until(
      () => !webContents.getAllWebContents().some((w) => w.getURL().startsWith(origin)),
      "review tab cleanup",
    );
    console.log("Electron review browser passed");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await peer?.close();
    await provider.close();
    site.closeAllConnections();
    await new Promise((resolve) => site.close(resolve));
    app.once("will-quit", () => {
      rmSync(root, { recursive: true, force: true });
      if (process.exitCode) app.exit(process.exitCode);
    });
    app.quit();
  }
}

void verify();
