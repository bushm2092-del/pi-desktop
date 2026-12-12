import { BusinessErrorCode, RpcError, type mobilePairingMethods } from "@pi-desktop/protocol";
import type { DesktopRelay } from "../relay/desktop-relay.js";
import type { ConnectionState, Handlers } from "./dispatcher.js";

function requireDesktop(connection: ConnectionState) {
  if (!connection.nativeFolders || connection.remote) {
    throw new RpcError(BusinessErrorCode.Unauthorized, "此操作需要本机桌面窗口", {
      issue: "desktopWindowRequired",
    });
  }
}

export function mobilePairingHandlers(relay: DesktopRelay): Pick<Handlers, keyof typeof mobilePairingMethods> {
  return {
    "mobilePairing.setup": (_, { connection }) => {
      requireDesktop(connection);
      return relay.setup();
    },
    "mobilePairing.connect": (params, { connection }) => {
      requireDesktop(connection);
      return relay.configure(params);
    },
    "mobilePairing.status": (_, { connection }) => {
      requireDesktop(connection);
      return relay.status();
    },
    "mobilePairing.create": ({ webUrl }, { connection }) => {
      requireDesktop(connection);
      return relay.issue(webUrl);
    },
    "mobilePairing.devices": (_, { connection }) => {
      requireDesktop(connection);
      return relay.devices();
    },
    "mobilePairing.revokeDevice": ({ deviceId }, { connection }) => {
      requireDesktop(connection);
      return relay.revokeDevice(deviceId);
    },
  };
}
