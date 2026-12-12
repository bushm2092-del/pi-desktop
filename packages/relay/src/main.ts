import { registryPath } from "./config.js";
import { startRelay } from "./relay.js";

try {
  const port = Number(process.env.PI_RELAY_PORT ?? 4180);
  const host = process.env.PI_RELAY_HOST ?? "127.0.0.1";
  if (!Number.isInteger(port) || port < 0 || port > 65_535) throw new Error("无效的 PI_RELAY_PORT");
  const relay = await startRelay({ host, port, databasePath: registryPath() });
  console.log(`Pi Desktop Relay listening on ${host}:${relay.port}`);
  const shutdown = () =>
    void relay.close().catch((error) => {
      console.error(error);
      process.exitCode = 1;
    });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
