import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { pairingLink, webEntry } from "@pi-desktop/platform/pairing";
import { relayAddress, relayServerIdSchema } from "@pi-desktop/protocol";
import QRCode from "qrcode";
import { registryPath } from "./config.js";
import { RelayRegistry } from "./registry.js";

const usage =
  "用法：pnpm relay:pair <serverId> [--web <https://…> --relay <wss://…> [--out <二维码.png> | --link]]";

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      web: { type: "string" },
      relay: { type: "string" },
      out: { type: "string" },
      link: { type: "boolean" },
    },
  });
  const serverId = relayServerIdSchema.safeParse(positionals[0]);
  if (!serverId.success || positionals.length !== 1) throw new Error(usage);

  const web = values.web && webEntry(values.web);
  const relay = values.relay && relayAddress(values.relay);
  if (
    (values.web !== undefined || values.relay !== undefined || values.out !== undefined || values.link) &&
    (!web || !relay || relay.protocol !== "wss:" || (values.out !== undefined && values.link))
  ) {
    throw new Error(usage);
  }

  const registry = new RelayRegistry(registryPath());
  let code: string | undefined;
  try {
    code = registry.issuePairing(serverId.data)?.code;
  } finally {
    registry.close();
  }
  if (!code) throw new Error("远程主机尚未注册");

  if (web && relay) {
    const link = pairingLink(web, relay, code);
    if (values.out) {
      await writeFile(values.out, await QRCode.toBuffer(link, { width: 512 }), { flag: "wx", mode: 0o600 });
      console.log(values.out);
    } else if (values.link) {
      console.log(link);
    } else {
      console.log(await QRCode.toString(link, { type: "terminal", small: true }));
    }
  } else {
    console.log(code);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
