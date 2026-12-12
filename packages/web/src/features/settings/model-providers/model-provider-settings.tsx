import { RadiusSearchProvider } from "./radius-search";
import { useLingui } from "@lingui/react/macro";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CustomModelProvider } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { Plus } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useModels } from "../../composer/models";
import { activeHost, useRemoteHosts } from "../../remote/remote-hosts";
import { useRpc } from "../../rpc/rpc-provider";
import { AddProviderForm } from "./add-provider-form";
import { BuiltinProviderEditor } from "./builtin-provider-editor";
import { CustomProviderForm } from "./custom-provider-form";
import { ProviderAuthentication, SignedInAccountRow } from "./provider-authentication";
import { ProviderCard, ProviderError } from "./provider-ui";
import { RemoveProviderDialog } from "./remove-provider-dialog";

function RemoteModelSettings() {
  const { t } = useLingui();
  const models = useModels();
  return (
    <div className="grid gap-3">
      <p className="text-sm text-secondary">{t`Manage providers on the computer running this workspace.`}</p>
      {models.isPending && <p role="status" className="text-sm text-tertiary">{t`Loading models…`}</p>}
      {models.error && <ProviderError>{errorMessage(models.error)}</ProviderError>}
      {models.data?.length ? (
        <ul className="rounded-xl border border-subtle bg-surface-secondary">
          {models.data.map((model) => (
            <li
              key={JSON.stringify([model.provider, model.id])}
              className="grid min-w-0 gap-0.5 border-b border-subtle px-3 py-2 last:border-b-0"
            >
              <span className="truncate text-sm text-emphasis">{model.name}</span>
              <span className="truncate text-xs text-tertiary">
                {model.provider}/{model.id}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        models.data && (
          <p className="text-sm text-tertiary">{t`No models are available in this workspace.`}</p>
        )
      )}
    </div>
  );
}

function CustomProviderCard({
  provider,
  revision,
  open,
  onToggle,
  onClose,
}: {
  provider: CustomModelProvider;
  revision: string;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const { t } = useLingui();
  return (
    <ProviderCard
      providerId={provider.id}
      title={provider.name}
      description={provider.name === provider.id ? undefined : provider.id}
      status={provider}
      open={open}
      onToggle={onToggle}
    >
      <div className="grid min-w-0 gap-3">
        {!!provider.methods?.length && <ProviderAuthentication provider={provider} />}
        {provider.config ? (
          <CustomProviderForm provider={provider} revision={revision} onDone={onClose} onCancel={onClose} />
        ) : (
          <p className="text-sm text-tertiary">{t`Edit this provider in Pi’s models.json.`}</p>
        )}
        <div className="flex flex-wrap gap-2 border-t border-subtle pt-3">
          <RemoveProviderDialog provider={provider} revision={revision} />
        </div>
        {!provider.methods?.length && provider.stored === "oauth" && (
          <SignedInAccountRow provider={provider} />
        )}
      </div>
    </ProviderCard>
  );
}

function LocalModelSettings() {
  const { t } = useLingui();
  const rpc = useRpc();
  const query = useQuery({
    queryKey: ["model-providers"],
    queryFn: () => rpc.request("models.providers", {}),
    refetchOnMount: "always",
  });
  const [adding, setAdding] = useState(false);
  const [expanded, setExpanded] = useState<string>();
  const cache = useQueryClient();
  const list = useRef<HTMLDivElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (adding || restoreFocus.current === null) return;
    const card = Array.from(
      list.current?.querySelectorAll<HTMLButtonElement>("[data-provider-id]") ?? [],
    ).find((button) => button.dataset.providerId === restoreFocus.current);
    (card ?? addButton.current)?.focus();
    if (card || !restoreFocus.current || !query.isFetching) restoreFocus.current = null;
  }, [adding, query.data, query.isFetching]);
  function finish(id?: string) {
    restoreFocus.current = id ?? "";
    if (id) {
      void cache.invalidateQueries({ queryKey: ["model-providers"] });
      void cache.invalidateQueries({ queryKey: ["models"] });
    }
    setAdding(false);
  }
  const toggle = (id: string) => setExpanded((current) => (current === id ? undefined : id));
  const close = (id: string) => setExpanded((current) => (current === id ? undefined : current));

  if (!query.data)
    return query.error ? (
      <div className="grid gap-2">
        <ProviderError>{errorMessage(query.error)}</ProviderError>
        <Button
          className="justify-self-start"
          size="sm"
          variant="outline"
          onClick={() => void query.refetch()}
        >{t`Retry`}</Button>
      </div>
    ) : (
      <p role="status" className="text-sm text-tertiary">{t`Loading providers…`}</p>
    );

  const { builtins, custom, revision, configValid } = query.data;
  const sorted = [...builtins].sort((a, b) => a.name.localeCompare(b.name));
  const configured = sorted
    .filter((provider) => provider.authSource || provider.stored || provider.configured)
    .sort((a, b) => Number(b.id === "radius") - Number(a.id === "radius"));
  const available = sorted.filter((provider) => !configured.includes(provider));
  const canAdd =
    available.some((provider) => provider.methods.some((method) => method.interactive)) || configValid;
  if (adding)
    return (
      <AddProviderForm providers={available} allowCustom={configValid} revision={revision} onDone={finish} />
    );

  return (
    <div ref={list} className="grid min-w-0 gap-3">
      {!configValid && (
        <ProviderError>{t`Pi’s models.json needs attention before custom providers can be edited.`}</ProviderError>
      )}
      {query.error && <ProviderError>{errorMessage(query.error)}</ProviderError>}
      <header className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-emphasis">{t`Configured providers`}</h3>
        <Button
          ref={addButton}
          size="sm"
          variant="soft"
          disabled={!canAdd}
          onClick={() => {
            setExpanded(undefined);
            setAdding(true);
          }}
        >
          <Plus size={16} /> {t`Add provider`}
        </Button>
      </header>
      {!configured.length && !custom.length && (
        <p className="text-sm text-secondary">{t`Add a provider to use its models in your chats.`}</p>
      )}
      {(configured.length > 0 || custom.length > 0) && (
        <div className="overflow-hidden rounded-xl border border-default bg-surface divide-y divide-(--color-border)">
          {configured.map((provider) => (
            <ProviderCard
              key={provider.id}
              providerId={provider.id}
              title={provider.name}
              status={provider}
              open={expanded === provider.id}
              onToggle={() => toggle(provider.id)}
            >
              <BuiltinProviderEditor provider={provider} onDone={() => close(provider.id)} />
            </ProviderCard>
          ))}
          {custom.map((provider) => (
            <CustomProviderCard
              key={provider.id}
              provider={provider}
              revision={revision}
              open={expanded === provider.id}
              onToggle={() => toggle(provider.id)}
              onClose={() => close(provider.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ModelProviderSettings() {
  const host = useRemoteHosts(activeHost);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pe-2 pb-1 [scrollbar-gutter:stable]">
      {host ? <RemoteModelSettings /> : <RadiusSearchProvider><LocalModelSettings /></RadiusSearchProvider>}
    </div>
  );
}
