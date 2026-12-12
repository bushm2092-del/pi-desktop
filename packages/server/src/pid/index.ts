import { hostname } from "node:os";
import { dirname } from "node:path";
import { mkdir } from "node:fs/promises";
import { parseArgs } from "node:util";
import { pairingLink } from "@pi-desktop/platform/pairing";
import { mobileWebUrlSchema, relayAddress } from "@pi-desktop/protocol";
import QRCode from "qrcode";
import { loadServerConfig } from "../config.js";
import { startServer } from "../server.js";
import { acquirePidControl, requestPidPairing, servePidControl } from "./control.js";

const defaultRelay = "wss://learn-codex.tech/pi-relay";
const defaultWeb = "https://learn-codex.tech/pi/";

export async function runPidServer(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      relay: { type: "string" },
      web: { type: "string" },
      name: { type: "string" },
      port: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log(
      "用法：pid server [--relay <中转地址>] [--web <手机网页地址>] [--name <主机名称>] [--port <本地端口>]",
    );
    return;
  }
  const url = relayAddress(values.relay ?? process.env.PI_DESKTOP_RELAY_URL ?? defaultRelay).href;
  const webUrl = mobileWebUrlSchema.safeParse(
    values.web ?? process.env.PI_DESKTOP_DEFAULT_MOBILE_WEB_URL ?? defaultWeb,
  );
  if (!webUrl.success) throw new Error("请输入有效的 HTTPS 手机网页地址。");
  const name = (values.name ?? process.env.PI_DESKTOP_RELAY_NAME ?? hostname()).trim();
  if (!name || name.length > 128) throw new Error("主机名称必须包含 1 到 128 个字符。");
  const port = Number(values.port ?? process.env.PI_DESKTOP_PORT ?? 4175);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("无效的本地端口。");

  // Older service files may still export the former shared secret.
  delete process.env.PI_DESKTOP_RELAY_ENROLL_TOKEN;
  const config = await loadServerConfig();
  await mkdir(dirname(config.databasePath), { recursive: true, mode: 0o700 });
  const control = await acquirePidControl(config.databasePath);
  let server: Awaited<ReturnType<typeof startServer>> | undefined;
  let closeControl: Awaited<ReturnType<typeof servePidControl>> | undefined;
  let stop!: () => void;
  const stopped = new Promise<void>((resolve) => {
    stop = resolve;
  });
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    server = await startServer({
      ...config,
      port,
      webRoot: process.env.PI_DESKTOP_WEB_ROOT,
      relay: { url, name, onRegistered: (id) => console.log(`Pi Desktop Server ID ${id}`) },
    });
    closeControl = await servePidControl(control.path, webUrl.data, server.issuePairing);
    console.log(`Pi Desktop ${server.url}`);
    await stopped;
  } finally {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    try {
      await Promise.all([closeControl?.(), server?.close()]);
    } finally {
      await control.release();
    }
  }
}

export async function runPidPair(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      qr: { type: "boolean" },
      link: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.help) {
    console.log("用法：pid pair [--link | --qr]");
    return;
  }
  if (values.link && values.qr) throw new Error("请在 --link 和 --qr 中选择一种输出方式。");
  const { databasePath } = await loadServerConfig();
  const invitation = await requestPidPairing(databasePath);
  if (values.link || values.qr) {
    const link = pairingLink(new URL(invitation.webUrl), new URL(invitation.relayUrl), invitation.code);
    console.log(values.qr ? await QRCode.toString(link, { type: "terminal", small: true }) : link);
  } else {
    console.log(invitation.code);
  }
}
