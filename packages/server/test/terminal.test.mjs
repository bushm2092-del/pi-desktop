import assert from "node:assert/strict";
import { mkdtemp, mkdir, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { connect } from "./support/peer.mjs";

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(check, message) {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await check()) return;
    await sleep(100);
  }
  assert.fail(message);
}

test("terminals require handshake, run a real PTY and are cleaned up", { timeout: 30_000 }, async (t) => {
  const home = await realpath(await mkdtemp(join(tmpdir(), "pi-desktop-terminal-")));
  const webRoot = join(home, "web");
  await mkdir(webRoot);
  await writeFile(join(webRoot, "index.html"), "<!doctype html><html><head></head><body></body></html>");
  const { startServer } = await import("../dist/server.js");
  const server = await startServer({
    port: 0,
    webRoot,
    databasePath: join(home, "desktop.sqlite"),
    personalDirectory: home,
  });
  const peers = [];
  t.after(async () => {
    await Promise.all(peers.map((peer) => peer.close()));
    await server.close();
    await rm(home, { recursive: true, force: true });
  });
  const token = (await (await fetch(server.url)).text()).match(/name="pi-rpc-token" content="([^"]+)"/)?.[1];
  const open = async () => {
    const peer = await connect(server.url);
    peers.push(peer);
    return peer;
  };

  const anonymous = await open();
  assert.equal((await anonymous.request("terminal.open", {})).error.code, -32004);

  const peer = await open();
  await peer.request("system.initialize", { token });
  const opened = (await peer.request("terminal.open", { cwd: home, cols: 100, rows: 30 })).result;
  assert.equal(opened.cwd, home);
  const { terminalId } = opened;
  const output = () =>
    peer.frames
      .filter((frame) => frame.method === "terminal.output" && frame.params.terminalId === terminalId)
      .map((frame) => frame.params.data)
      .join("");

  await peer.request("terminal.input", {
    terminalId,
    data: "echo pty-$((20+22)); tty; echo $PI_DESKTOP_DEV_TOKEN-end\r",
  });
  await waitFor(() => output().includes("pty-42") && output().includes("-end"), "missing terminal output");
  assert.match(output(), /\/dev\/ttys\d+/);
  await peer.request("terminal.resize", { terminalId, cols: 120, rows: 40 });
  await peer.request("terminal.input", { terminalId, data: "stty size\r" });
  await waitFor(() => output().includes("40 120"), "resize was not applied");
  assert.equal((await anonymous.request("terminal.input", { terminalId, data: "x" })).error.code, -32004);

  // 其它连接看不到、也操作不了这个终端。
  const other = await open();
  await other.request("system.initialize", { token });
  assert.equal((await other.request("terminal.input", { terminalId, data: "x" })).error.code, -32001);
  assert.equal(
    other.frames.some((frame) => frame.method === "terminal.output"),
    false,
  );

  // 进程退出会推送 exit 并释放终端。
  await peer.request("terminal.input", { terminalId, data: "exit 3\r" });
  const exit = await peer.waitFrame((frame) => frame.method === "terminal.exit");
  assert.deepEqual(exit.params, { terminalId, exitCode: 3 });
  assert.equal((await peer.request("terminal.input", { terminalId, data: "x" })).error.code, -32001);

  // 数量上限，且 close 与断开连接都会杀掉 shell。
  const pids = [];
  for (let index = 0; index < 8; index++) {
    const { terminalId: id } = (await other.request("terminal.open", { cwd: home })).result;
    await other.request("terminal.input", { terminalId: id, data: "echo PID:$$:\r" });
    const frame = await other.waitFrame(
      (item) =>
        item.method === "terminal.output" &&
        item.params.terminalId === id &&
        /PID:\d+:/.test(item.params.data),
    );
    pids.push({ id, pid: Number(frame.params.data.match(/PID:(\d+):/)[1]) });
  }
  assert.equal((await other.request("terminal.open", { cwd: home })).error.code, -32002);
  await other.request("terminal.close", { terminalId: pids[0].id });
  await waitFor(() => !alive(pids[0].pid), "closed terminal process is still alive");
  assert.ok(pids.slice(1).every(({ pid }) => alive(pid)));
  await other.close();
  await waitFor(() => pids.every(({ pid }) => !alive(pid)), "disconnect left terminal processes behind");
});
