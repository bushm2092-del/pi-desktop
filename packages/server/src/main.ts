import { resolve } from "node:path";
import { hostname } from "node:os";
import { fileURLToPath } from "node:url";
import { mobileRelayUrlSchema, mobileWebUrlSchema } from "@pi-desktop/protocol";
import { loadServerConfig } from "./config.js";
import { connectParent } from "./desktop/parent-port.js";
import { startServer } from "./server.js";

const parent = connectParent();
const nativeFolderToken = parent ? process.env.PI_DESKTOP_NATIVE_FOLDER_TOKEN : undefined;
delete process.env.PI_DESKTOP_NATIVE_FOLDER_TOKEN;

async function main() {
  const port = Number(process.env.PI_DESKTOP_PORT ?? (parent ? 0 : 4175));
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("无效的 PI_DESKTOP_PORT");

  const { PI_DESKTOP_DEV_ORIGIN: devOrigin, PI_DESKTOP_DEV_TOKEN: devToken } = process.env;
  delete process.env.PI_DESKTOP_DEV_ORIGIN;
  delete process.env.PI_DESKTOP_DEV_TOKEN;
  const dev = parent && devOrigin && devToken ? { origin: devOrigin, token: devToken } : undefined;
  const webRoot = dev
    ? undefined
    : process.env.PI_DESKTOP_WEB_ROOT
      ? resolve(process.env.PI_DESKTOP_WEB_ROOT)
      : fileURLToPath(new URL("../../web/dist", import.meta.url));
  const relayUrl = process.env.PI_DESKTOP_RELAY_URL;
  // Do not pass an old deployment's registration secret to Pi subprocesses.
  delete process.env.PI_DESKTOP_RELAY_ENROLL_TOKEN;
  const server = await startServer({
    port,
    ...(await loadServerConfig()),
    webRoot,
    dev,
    hostActions: parent?.hostActions,
    nativeFolderToken,
    relayDefaults: parent
      ? {
          relayUrl: mobileRelayUrlSchema.safeParse(process.env.PI_DESKTOP_DEFAULT_RELAY_URL).data ?? null,
          webUrl: mobileWebUrlSchema.safeParse(process.env.PI_DESKTOP_DEFAULT_MOBILE_WEB_URL).data ?? null,
        }
      : undefined,
    relay: relayUrl
      ? {
          url: relayUrl,
          name: process.env.PI_DESKTOP_RELAY_NAME || hostname(),
          onRegistered: (serverId) => console.log(`Pi Desktop Server ID ${serverId}`),
        }
      : undefined,
  });
  const shutdown = () => {
    void server.close().then(
      () => process.exit(0),
      (error) => {
        console.error(error);
        process.exit(1);
      },
    );
  };

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  parent?.setShutdown(shutdown);
  if (parent) parent.send({ type: "backend.ready", url: server.url });
  else console.log(`Pi Desktop ${server.url}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  if (parent) parent.send({ type: "backend.failed", message });
  console.error(message);
  process.exitCode = 1;
  if (parent) setTimeout(() => process.exit(1), 100);
});
