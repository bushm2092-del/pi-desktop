import { errorMessage } from "@/i18n/error-message";
import { plural } from "@lingui/core/macro";
import { useLingui } from "@lingui/react/macro";
import type { I18n } from "@lingui/core";
import { msg } from "@lingui/core/macro";
import { useMutation, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { Settings2 } from "lucide-react";
import type { MethodParams, MethodResult } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { Popover, PopoverContent, PopoverTrigger } from "@pi-desktop/ui/components/popover";
import { useRpc } from "../../rpc/rpc-provider";
import { Switch } from "../settings-controls";
import { EmptyState, NoMatches, PageError, RowsSkeleton, SectionLabel, StatusNotice } from "./integration-ui";
import { mcpExposureLabels } from "./mcp-exposure";
import { mcpQueryKey } from "./queries";

type McpList = MethodResult<"mcp.list">;
type McpServer = McpList["servers"][number];

const statusLabels = {
  ready: msg`Connected`,
  failed: msg`Connection failed`,
  disabled: msg`Disabled`,
  hidden: mcpExposureLabels.hidden,
  codemodeDisabled: msg`CodeMode is off`,
  auth: msg`Authentication required`,
} as const;

const transportLabels = {
  stdio: "stdio",
  http: "Streamable HTTP",
} as const;

export function McpSettings({ context, search, query }: {
  context: MethodParams<"mcp.list">;
  search: string;
  query: UseQueryResult<McpList, Error>;
}) {
  const { t } = useLingui();
  const term = search.trim().toLowerCase();
  const servers =
    query.data?.servers.filter((server) =>
      `${server.name} ${server.tools.join(" ")}`.toLowerCase().includes(term),
    ) ?? [];

  if (query.isPending) return <RowsSkeleton variant="mcp" />;
  if (query.isError && !query.data)
    return <PageError message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  return (
    <div className="flex flex-col gap-3">
      {query.isFetching && query.data ? (
        <StatusNotice>{t`Reconnecting MCP servers and checking their tools…`}</StatusNotice>
      ) : null}
      {query.isError && query.data ? (
        <StatusNotice tone="warning">{t`Could not reconnect: ${errorMessage(query.error)}`}</StatusNotice>
      ) : null}
      {query.data?.invalid ? (
        <StatusNotice tone="warning">
          {t`Some Pi MCP configuration could not be read. Check it in the Pi CLI and reconnect. Existing servers are still available.`}
        </StatusNotice>
      ) : null}
      {query.data?.servers.length === 0 ? (
        <EmptyState
          description={t`No MCP servers are configured. Add a server to get started.`}
          action={
            <Button size="xs" onClick={() => void query.refetch()}>
              {t`Reconnect`}
            </Button>
          }
        />
      ) : term && servers.length === 0 ? (
        <NoMatches>{t`No matching MCP servers`}</NoMatches>
      ) : servers.length ? (
        <section aria-labelledby="mcp-server-heading">
          <div id="mcp-server-heading">
            <SectionLabel>{t`Servers`}</SectionLabel>
          </div>
          <ul className="overflow-hidden rounded-2xl border border-subtle bg-surface-secondary">
            {servers.map((server) => (
              <McpServerRow
                key={server.name}
                context={context}
                server={server}
                refreshing={query.isFetching}
                onReconnect={() => query.refetch()}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function McpServerRow({
  context,
  server,
  refreshing,
  onReconnect,
}: {
  context: MethodParams<"mcp.list">;
  server: McpServer;
  refreshing: boolean;
  onReconnect: () => Promise<unknown>;
}) {
  const { t, i18n } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const queryKey = mcpQueryKey(context.projectId, context.threadId);
  const change = useMutation<
    MethodResult<"mcp.setEnabled">,
    Error,
    { enabled: boolean },
    { previous?: McpList }
  >({
    mutationFn: ({ enabled }) =>
      rpc.request("mcp.setEnabled", { ...context, name: server.name, scope: server.scope, enabled }),
    onMutate: async ({ enabled }) => {
      await cache.cancelQueries({ queryKey });
      const previous = cache.getQueryData<McpList>(queryKey);
      cache.setQueryData<McpList>(queryKey, (current) =>
        current
          ? {
              ...current,
              servers: current.servers.map((item) =>
                item.name === server.name
                  ? { ...item, enabled, status: enabled ? item.status : "disabled" }
                  : item,
              ),
            }
          : current,
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) cache.setQueryData(queryKey, context.previous);
    },
    onSettled: () => {
      void cache.invalidateQueries({ queryKey: ["mcp"] });
    },
  });
  const pending = change.isPending;
  const enabled = change.variables && pending ? change.variables.enabled : server.enabled;
  const status = pending ? (enabled ? t`Connecting…` : t`Disabling…`) : serverSummary(server, i18n);

  return (
    <li className="border-b border-subtle last:border-b-0">
      <div className="group flex min-h-[52px] items-center gap-2 px-3 py-2 transition-colors hover:bg-secondary-ghost-hover motion-reduce:transition-none">
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-default">{server.name}</div>
          <div className="truncate text-xs leading-5 text-tertiary">{status}</div>
        </div>
        <span className="shrink-0 text-sm text-tertiary">{server.scope === "project" ? t`Project` : t`User`}</span>
        <McpDetails
          server={server}
          enabled={enabled}
          pending={pending}
          refreshing={refreshing}
          onReconnect={onReconnect}
        />
        <Switch
          size="compact"
          label={`${enabled ? t`Disable` : t`Enable`} ${server.name}`}
          checked={enabled}
          disabled={pending}
          onChange={(next) => change.mutate({ enabled: next })}
        />
      </div>
      {change.error ? (
        <p role="alert" className="border-t border-subtle px-3 py-2 text-xs text-(--color-text-danger)">
          {errorMessage(change.error)}
        </p>
      ) : null}
    </li>
  );
}

function McpDetails({
  server,
  enabled,
  pending,
  refreshing,
  onReconnect,
}: {
  server: McpServer;
  enabled: boolean;
  pending: boolean;
  refreshing: boolean;
  onReconnect: () => Promise<unknown>;
}) {
  const { t, i18n } = useLingui();
  const explanation =
    server.status === "codemodeDisabled"
      ? t`Enable CodeMode in plugin settings to use this server.`
      : server.status === "auth"
        ? t`This server requires authentication. Authenticate in the Pi CLI, then reconnect.`
        : server.status === "failed"
          ? t`Could not connect. Check Pi's MCP configuration and the server status, then reconnect.`
          : null;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <IconButton
          variant="transparent"
          size="xs"
          className="size-7 shrink-0 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 [@media(pointer:coarse)]:opacity-100"
          aria-label={t`View details for ${server.name}`}
        >
          <Settings2 size={15} />
        </IconButton>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(360px,calc(100dvw-32px))] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-medium text-emphasis">{server.name}</h3>
            <p className="mt-0.5 text-xs text-tertiary">
              {server.scope === "project" ? t`Project` : t`User`} · {transportLabels[server.transport]} ·{" "}
              {i18n._(mcpExposureLabels[server.exposure])}
            </p>
          </div>
          <span className="shrink-0 text-xs text-tertiary">
            {pending ? (enabled ? t`Connecting…` : t`Disabling…`) : i18n._(statusLabels[server.status])}
          </span>
        </div>
        {explanation ? <p className="mt-3 text-xs leading-5 text-tertiary">{explanation}</p> : null}
        <div className="mt-4 border-t border-subtle pt-3">
          <h4 className="text-xs font-medium text-default">{t`Tools (${server.tools.length})`}</h4>
          {server.tools.length ? (
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto font-mono text-xs text-tertiary">
              {server.tools.map((tool) => (
                <li key={tool} className="truncate">
                  {tool}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-tertiary">
              {server.status === "ready" ? t`No tools were found.` : null}
              {!server.enabled ? t`This server is disabled and will not connect.` : null}
            </p>
          )}
        </div>
        <Button
          className="mt-4 h-8 px-3 text-sm"
          disabled={refreshing}
          onClick={() => void onReconnect()}
        >
          {refreshing ? t`Reconnecting…` : t`Reconnect`}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function serverSummary(server: McpServer, i18n: I18n) {
  if (server.status !== "ready") return i18n._(statusLabels[server.status]);
  return i18n._(msg`${transportLabels[server.transport]} · ${plural(server.tools.length, { one: "# tool", other: "# tools" })}`);
}
