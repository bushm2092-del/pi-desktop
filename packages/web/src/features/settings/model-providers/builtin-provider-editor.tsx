import { useLingui } from "@lingui/react/macro";
import type { BuiltinModelOverride, BuiltinModelProvider, MethodResult } from "@pi-desktop/protocol";
import { providerBaseUrl } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import { modelDraft, modelEdit, type ModelDraft } from "./model-draft";
import { ProviderAuthentication } from "./provider-authentication";
import { ProviderModelRow } from "./provider-model-row";
import { ProviderError, ProviderField, ProviderInput, ProviderModelScroll } from "./provider-ui";

type Settings = MethodResult<"models.builtinProviderSettings">;

function drafts(models: Settings["models"]) {
  return models.map((model) => modelDraft(model, model.id));
}

function changes(models: ModelDraft[], baseline: Settings["models"]): BuiltinModelOverride[] {
  const before = new Map(drafts(baseline).map((row) => [row.id, modelEdit(row)]));
  const different = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  return models.flatMap((row) => {
    const next = modelEdit(row);
    const original = before.get(row.id)!;
    const name = next.name && next.name !== original.name ? next.name : undefined;
    const configuration = Object.fromEntries(
      Object.entries(next.configuration ?? {}).flatMap(([key, value]) => {
        const previous = original.configuration?.[key as keyof typeof original.configuration];
        if (!different(value, previous)) return [];
        return [[key, value ?? null]];
      }),
    );
    return name || Object.keys(configuration).length ? [{ id: row.id, name, configuration }] : [];
  });
}

function BuiltinSettingsForm({
  id,
  formId,
  settings,
  onDone,
  authBusy,
  saving,
  onSavingChange,
}: {
  id: string;
  formId: string;
  settings?: Settings;
  onDone: () => void;
  authBusy: boolean;
  saving: boolean;
  onSavingChange: (saving: boolean) => void;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const [draft] = useState(settings);
  const [baseUrl, setBaseUrl] = useState(draft?.baseUrl ?? "");
  const [models, setModels] = useState(() => drafts(draft?.models ?? []));
  const [restoreDefaults, setRestoreDefaults] = useState(false);
  const customized = !!draft && !restoreDefaults && changes(models, draft.defaults).length > 0;
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || authBusy) return;
    setError("");
    const keyField = event.currentTarget.elements.namedItem("provider-api-key");
    const apiKey = keyField instanceof HTMLInputElement ? keyField.value : "";
    if (apiKey && (!apiKey.trim() || /[\u0000-\u001f\u007f]/u.test(apiKey))) {
      setError(t`Enter an API key without control characters.`);
      return;
    }
    const address = baseUrl.trim();
    if (address && address !== draft?.baseUrl && !providerBaseUrl.safeParse(address).success) {
      setError(t`Enter an HTTP or HTTPS API base URL without credentials, a query, or a fragment.`);
      return;
    }
    const overrides = changes(models, (restoreDefaults ? draft?.defaults : draft?.models) ?? []);
    if (
      overrides.some(
        ({ configuration }) =>
          Number.isNaN(configuration?.contextWindow) || Number.isNaN(configuration?.maxTokens),
      )
    ) {
      setError(t`Enter token limits as positive counts, such as 128K or 1M.`);
      return;
    }
    if (overrides.some(({ configuration }) => configuration?.input?.length === 0)) {
      setError(t`Select at least one input type for each model.`);
      return;
    }
    const baseUrlOverride = address === (draft?.baseUrl?.trim() ?? "") ? undefined : address || null;
    onSavingChange(true);
    try {
      if (apiKey) {
        await rpc.request("models.auth.saveKey", { provider: id, apiKey });
        if (keyField instanceof HTMLInputElement) keyField.value = "";
      }
      if (draft && (baseUrlOverride !== undefined || restoreDefaults || overrides.length > 0)) {
        await rpc.request("models.saveBuiltinProvider", {
          id,
          revision: draft.revision,
          baseUrl: baseUrlOverride,
          restoreDefaults,
          models: overrides,
        });
      }
      onDone();
    } catch (error) {
      setError(errorMessage(error instanceof Error ? error : new Error()));
    } finally {
      onSavingChange(false);
      void cache.invalidateQueries({ queryKey: ["model-providers"] });
      void cache.invalidateQueries({ queryKey: ["models"] });
    }
  }

  return (
    <form id={formId} onSubmit={submit} className="grid min-w-0 gap-3 border-t border-subtle pt-3">
      {draft && (
        <fieldset className="grid min-w-0 gap-3" disabled={authBusy || saving}>
          <ProviderField label={t`API base URL`}>
            <ProviderInput
              value={baseUrl}
              maxLength={2048}
              placeholder={draft.defaultBaseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
            />
          </ProviderField>
          {models.length > 0 && (
            <section className="grid min-w-0 gap-2 border-t border-subtle pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-emphasis">{t`Model catalog`}</h4>
                {(customized || restoreDefaults) && (
                  <Button
                    variant="outline"
                    disabled={restoreDefaults}
                    onClick={() => {
                      setModels(drafts(draft.defaults));
                      setRestoreDefaults(true);
                    }}
                  >
                    {t`Restore default models`}
                  </Button>
                )}
              </div>
              <ProviderModelScroll>
                {models.map((model, index) => (
                  <ProviderModelRow
                    key={model.key}
                    model={model}
                    position={index + 1}
                    onChange={(patch) =>
                      setModels((rows) =>
                        rows.map((row) => (row.key === model.key ? { ...row, ...patch } : row)),
                      )
                    }
                  />
                ))}
              </ProviderModelScroll>
            </section>
          )}
        </fieldset>
      )}
      {error && <ProviderError>{error}</ProviderError>}
      <div className="flex justify-end gap-2">
        <Button variant="outline" disabled={authBusy || saving} onClick={onDone}>
          {t`Cancel`}
        </Button>
        <Button color="primary" variant="solid" type="submit" disabled={authBusy || saving}>
          {saving ? t`Saving…` : t`Save`}
        </Button>
      </div>
    </form>
  );
}

export function BuiltinProviderEditor({
  provider,
  onDone,
}: {
  provider: BuiltinModelProvider;
  onDone: () => void;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const formId = useId();
  const [authBusy, setAuthBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const query = useQuery({
    queryKey: ["model-providers", "edit", provider.id],
    queryFn: () => rpc.request("models.builtinProviderSettings", { id: provider.id }),
    refetchOnMount: "always",
  });
  const loading = query.isPending || (query.isFetching && !query.isFetchedAfterMount);
  const canEnterKey = provider.methods.some((method) => method.type === "api_key" && method.inline);
  return (
    <div className="grid min-w-0 gap-3">
      <ProviderAuthentication
        provider={provider}
        onBusyChange={setAuthBusy}
        keyForm={formId}
        disabled={saving || loading}
      />
      {loading && <p role="status" className="text-sm text-tertiary">{t`Loading models…`}</p>}
      {query.error && <ProviderError>{errorMessage(query.error)}</ProviderError>}
      {!loading && (query.data || canEnterKey) ? (
        <BuiltinSettingsForm
          key={query.data ? "settings" : "key"}
          id={provider.id}
          formId={formId}
          settings={query.data}
          onDone={onDone}
          authBusy={authBusy}
          saving={saving}
          onSavingChange={setSaving}
        />
      ) : (
        <Button variant="outline" className="justify-self-end" disabled={authBusy} onClick={onDone}>
          {t`Cancel`}
        </Button>
      )}
    </div>
  );
}
