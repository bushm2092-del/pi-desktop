import { createHash } from "node:crypto";
import { lstat, mkdir, realpath, unlink } from "node:fs/promises";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { mobilePairingMethods, mobileWebUrlSchema, type MethodResult } from "@pi-desktop/protocol";
import lockfile from "proper-lockfile";

const invitationSchema = mobilePairingMethods["mobilePairing.create"].result.extend({
  webUrl: mobileWebUrlSchema,
});

async function socketPath(databasePath: string) {
  if (process.getuid === undefined) throw new Error("pid server 和 pid pair 需要 Unix 环境。");
  const state = join(tmpdir(), `pi-desktop-${process.getuid()}`);
  await mkdir(state, { mode: 0o700, recursive: true });
  const directory = await lstat(state);
  if (!directory.isDirectory() || directory.uid !== process.getuid() || directory.mode & 0o077) {
    throw new Error("Pi Desktop 本地控制目录的权限无效。");
  }
  const database = await realpath(databasePath).catch(async (error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
    return join(await realpath(dirname(databasePath)), basename(databasePath));
  });
  const hash = createHash("sha256").update(database).digest("hex");
  return join(state, `${hash.slice(0, 20)}.sock`);
}

export async function acquirePidControl(databasePath: string) {
  const path = await socketPath(databasePath);
  const release = await lockfile.lock(path, { realpath: false }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ELOCKED") throw new Error("这份数据库已有 pid server 实例正在运行。");
    throw error;
  });
  return { path, release };
}

export async function servePidControl(
  path: string,
  webUrl: string,
  issuePairing: (webUrl: string) => Promise<MethodResult<"mobilePairing.create">>,
) {
  await unlink(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  });
  const http = createServer(async (req, res) => {
    if (req.method !== "POST" || req.url !== "/pair") {
      res.writeHead(404).end();
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json");
    try {
      const invitation = await issuePairing(webUrl);
      res.end(JSON.stringify({ ...invitation, webUrl }));
    } catch (error) {
      res
        .writeHead(503)
        .end(JSON.stringify({ error: error instanceof Error ? error.message : "无法生成配对码。" }));
    }
  });
  await new Promise<void>((resolve, reject) => {
    http.once("error", reject);
    http.listen(path, () => {
      http.off("error", reject);
      resolve();
    });
  });
  return () =>
    new Promise<void>((resolve, reject) => {
      http.close((error) => (error ? reject(error) : resolve()));
    });
}

export async function requestPidPairing(databasePath: string) {
  const path = await socketPath(databasePath).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") throw new Error("请先启动 pid server。");
    throw error;
  });
  return new Promise<ReturnType<typeof invitationSchema.parse>>((resolve, reject) => {
    const req = request({ socketPath: path, path: "/pair", method: "POST" }, (res) => {
      res.setEncoding("utf8");
      let body = "";
      res.on("error", reject);
      res.on("data", (chunk: string) => {
        body += chunk;
        if (body.length > 8192) res.destroy(new Error("本地配对响应无效。"));
      });
      res.on("end", () => {
        try {
          const data = JSON.parse(body);
          if (res.statusCode !== 200)
            throw new Error(typeof data?.error === "string" ? data.error : "无法生成配对码。");
          resolve(invitationSchema.parse(data));
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on("error", (error: NodeJS.ErrnoException) =>
      reject(
        error.code === "ENOENT" || error.code === "ECONNREFUSED" ? new Error("请先启动 pid server。") : error,
      ),
    );
    req.setTimeout(12_000, () => req.destroy(new Error("等待中转生成配对码超时。")));
    req.end();
  });
}
