import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const registryPath = () =>
  resolve(process.env.PI_RELAY_DB ?? join(homedir(), ".pi-desktop", "relay.sqlite"));
