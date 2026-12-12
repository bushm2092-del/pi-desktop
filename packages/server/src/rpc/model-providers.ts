import {
  type ModelProviderAuth,
  builtinModelCatalog,
  builtinProviderSettings,
  discoverProviderModels,
  isBuiltinProvider,
  listModelProviders,
  radiusSearchStatus,
  checkRadiusSearch,
  enableRadiusSearch,
  updateProviderConfig,
} from "@pi-desktop/core";
import { BusinessErrorCode, RpcError, type modelProviderMethods } from "@pi-desktop/protocol";
import { requireHost, type HostActions } from "../desktop/host-actions.js";
import type { ConnectionState, Handlers } from "./dispatcher.js";

function local({ connection }: { connection: ConnectionState }) {
  if (connection.remote) throw new RpcError(BusinessErrorCode.Unauthorized, "此操作需要本机连接");
  return connection.id;
}

export function modelProviderHandlers(auth: ModelProviderAuth, changed: () => void, host?: HostActions) {
  return {
    "models.radiusSearch.check": (_params, context) => {
      local(context);
      return checkRadiusSearch();
    },
    "models.radiusSearch.status": (_params, context) => {
      local(context);
      return radiusSearchStatus();
    },
    "models.radiusSearch.enable": (_params, context) => {
      local(context);
      return enableRadiusSearch();
    },
    "models.providers": (_params, context) => {
      local(context);
      return listModelProviders();
    },
    "models.saveProvider": async (params, context) => {
      local(context);
      await updateProviderConfig(params, isBuiltinProvider);
      context.afterReply(changed);
      return {};
    },
    "models.removeProvider": async (params, context) => {
      local(context);
      await updateProviderConfig({ ...params, action: "remove" }, isBuiltinProvider);
      context.afterReply(changed);
      return {};
    },
    "models.discover": (params, context) => {
      local(context);
      return discoverProviderModels(params);
    },
    "models.providerCatalog": ({ id }, context) => {
      local(context);
      return builtinModelCatalog(id);
    },
    "models.builtinProviderSettings": ({ id }, context) => {
      local(context);
      return builtinProviderSettings(id);
    },
    "models.saveBuiltinProvider": async (params, context) => {
      local(context);
      await updateProviderConfig({ ...params, action: "builtin" }, isBuiltinProvider);
      context.afterReply(changed);
      return {};
    },
    "models.auth.start": (params, context) => {
      auth.start(local(context), params);
      return {};
    },
    "models.auth.saveKey": async (params, context) => {
      local(context);
      await auth.saveKey(params);
      return {};
    },
    "models.auth.status": ({ id }, context) => auth.status(local(context), id),
    "models.auth.answer": (params, context) => {
      auth.answer(local(context), params);
      return {};
    },
    "models.auth.open": async ({ id }, context) => {
      const url = auth.openUrl(local(context), id);
      await requireHost(host).openModelLogin(url);
      return {};
    },
    "models.auth.cancel": ({ id }, context) => {
      auth.cancel(local(context), id);
      return {};
    },
    "models.auth.logout": async (params, context) => {
      local(context);
      await auth.logout(params);
      return {};
    },
  } satisfies Pick<Handlers, keyof typeof modelProviderMethods>;
}
