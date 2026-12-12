import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const args = process.argv.slice(2);
const check = args[0] === "--check";
if (args.length > (check ? 1 : 0)) throw new Error("Usage: pnpm deploy:web [--check]");

const target = process.env.PI_WEB_SSH_TARGET || "root@39.96.68.108";
if (!/^\w[\w.-]*@\w[\w.-]*$/.test(target)) throw new Error("PI_WEB_SSH_TARGET must be user@host");

const ssh = ["-o", "BatchMode=yes", "-o", "StrictHostKeyChecking=yes", "-o", "ConnectTimeout=10"];
if (process.env.PI_WEB_SSH_IDENTITY_FILE) {
  ssh.push("-o", "IdentitiesOnly=yes", "-i", process.env.PI_WEB_SSH_IDENTITY_FILE);
}
if (process.env.PI_WEB_SSH_KNOWN_HOSTS_FILE) {
  ssh.push("-o", `UserKnownHostsFile=${process.env.PI_WEB_SSH_KNOWN_HOSTS_FILE}`);
}

const quote = (value) => "'" + value.replaceAll("'", "'\"'\"'") + "'";
const remote = readFileSync(new URL("./deploy-web-on-server.py", import.meta.url), "utf8");

execFileSync("pnpm", ["build:web"], { cwd: root, stdio: "inherit" });
const temp = mkdtempSync(join(tmpdir(), "pi-web-"));
const archive = join(temp, "web.tar.gz");
try {
  execFileSync("tar", ["-C", "packages/web/dist", "-czf", archive, "."], {
    cwd: root,
    env: { ...process.env, COPYFILE_DISABLE: "1" },
    stdio: "inherit",
  });
  const payload = readFileSync(archive);
  const digest = createHash("sha256").update(payload).digest("hex");
  const command = `python3 -c ${quote(remote)} ${digest} ${check ? "--check" : ""}`;
  execFileSync("ssh", [...ssh, target, command], { input: payload, stdio: ["pipe", "inherit", "inherit"] });
} finally {
  try {
    unlinkSync(archive);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  } finally {
    rmdirSync(temp);
  }
}
