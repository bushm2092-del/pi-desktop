import { useLingui } from "@lingui/react/macro";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import {
  compatibleApis,
  providerBaseUrl,
  type CompatibleApi,
  type CustomModelProvider,
  type MethodParams,
} from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { Select } from "@pi-desktop/ui/components/select";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import { modelDraft, modelEdit, type ModelDraft } from "./model-draft";
import { ProviderModelList } from "./provider-model-list";
import { ExistingKeyInput, ProviderError, ProviderField, ProviderInput } from "./provider-ui";

const apiLabels: Record<CompatibleApi, string> = {
  "openai-completions": "Chat Completions",
  "openai-responses": "Responses",
  "anthropic-messages": "Anthropic Messages",
  "google-generative-ai": "Google Generative AI",
};

export function CustomProviderForm({
  provider,
  revision,
  onDone,
  onBusyChange,
  onCancel,
}: {
  provider?: CustomModelProvider;
  revision: string;
  onDone: (id: string) => void;
  onCancel: () => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const config = provider?.config;
  const [id, setId] = useState(provider?.id ?? "");
  const [name, setName] = useState(provider?.name ?? "");
  const [baseUrl, setBaseUrl] = useState(config?.baseUrl ?? "");
  const [api, setApi] = useState<CompatibleApi | "">(
    provider ? (compatibleApis.find((item) => item === config?.api) ?? "") : "openai-completions",
  );
  const [models, setModels] = useState<ModelDraft[]>(() =>
    config?.models.length
      ? config.models.map((model) => modelDraft({ ...model, previousId: model.id }, model.id))
      : [modelDraft()],
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [discoveryStatus, setDiscoveryStatus] = useState("");
  const form = useRef<HTMLFormElement>(null);
  // Capture the version the draft started from, even if a background refresh loads newer settings.
  const [draftRevision] = useState(revision);

  function getApiKey() {
    return String(new FormData(form.current!).get("provider-api-key") ?? "") || undefined;
  }

  function validKey(apiKey: string | undefined) {
    if (apiKey && (!apiKey.trim() || /[\u0000-\u001f\u007f]/u.test(apiKey))) {
      setError(t`Enter an API key without control characters.`);
      return false;
    }
    return true;
  }

  async function discover() {
    if (!api || !providerBaseUrl.safeParse(baseUrl).success || discovering) return;
    const apiKey = getApiKey();
    if (!validKey(apiKey)) return;
    setError("");
    setDiscoveryStatus("");
    setDiscovering(true);
    onBusyChange?.(true);
    try {
      const discovered = await rpc.request("models.discover", {
        api,
        baseUrl,
        apiKey,
        savedProvider: provider ? { id: provider.id, revision: draftRevision } : undefined,
      });
      const known = new Set(models.map(({ id }) => id.trim()));
      const existing = models.filter(
        (row) =>
          row.previousId ||
          row.id ||
          row.name ||
          row.contextWindow ||
          row.maxTokens ||
          row.input ||
          row.reasoning !== undefined ||
          row.thinkingLevelMap,
      );
      const added = discovered
        .filter(({ id }) => !known.has(id))
        .slice(0, 512 - existing.length)
        .map(({ id, name, ...configuration }) => modelDraft({ id, name, configuration }));
      if (added.length) {
        setModels([...existing, ...added]);
        setDiscoveryStatus(t`Added ${added.length} models to the draft.`);
      } else {
        setDiscoveryStatus(t`No new models were added.`);
      }
    } catch (error) {
      setError(error instanceof Error ? errorMessage(error) : t`Could not fetch models.`);
    } finally {
      setDiscovering(false);
      onBusyChange?.(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || discovering) return;
    const apiKey = getApiKey();
    const ids = models.map(({ id }) => id.trim());
    if (!provider && !/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) {
      setError(t`Use lowercase letters, numbers, and hyphens for the provider ID.`);
      return;
    }
    if (!validKey(apiKey)) return;
    if (!name.trim() || !providerBaseUrl.safeParse(baseUrl).success) {
      setError(
        t`Enter a name and an HTTP or HTTPS API base URL without credentials, a query, or a fragment.`,
      );
      return;
    }
    if (!ids.length || ids.some((id) => !id) || new Set(ids).size !== ids.length) {
      setError(t`Enter at least one model and use a unique ID for each row.`);
      return;
    }
    const edits = models.map(modelEdit);
    if (
      edits.some(
        ({ configuration }) =>
          Number.isNaN(configuration?.contextWindow) || Number.isNaN(configuration?.maxTokens),
      )
    ) {
      setError(t`Enter token limits as positive counts, such as 128K or 1M.`);
      return;
    }
    if (edits.some(({ configuration }) => configuration?.input?.length === 0)) {
      setError(t`Select at least one input type for each model.`);
      return;
    }
    const common = {
      id,
      name,
      baseUrl,
      models: edits,
      apiKey,
      revision: draftRevision,
    };
    const input: MethodParams<"models.saveProvider"> = provider
      ? { ...common, action: "edit", api: api || undefined }
      : { ...common, action: "add", api: api || "openai-completions" };
    setSaving(true);
    onBusyChange?.(true);
    setError("");
    try {
      await rpc.request("models.saveProvider", input);
      onDone(id);
    } catch (error) {
      setError(error instanceof Error ? errorMessage(error) : t`Could not save the provider.`);
    } finally {
      setSaving(false);
      onBusyChange?.(false);
      void cache.invalidateQueries({ queryKey: ["model-providers"] });
      void cache.invalidateQueries({ queryKey: ["models"] });
    }
  }

  return (
    <form ref={form} onSubmit={submit} className="grid min-w-0 gap-3">
      <fieldset disabled={saving || discovering} className="grid min-w-0 gap-3">
        <ProviderField label={t`API key`}>
          <ExistingKeyInput autoFocus={!provider} configured={!!provider?.hasConfigKey} />
        </ProviderField>
        <p className="text-xs text-tertiary">
          {provider?.stored
            ? t`Pi uses the credential stored in auth.json before this API key.`
            : t`For local servers that accept any key, enter a placeholder to make the model available in Pi.`}
        </p>
        <div className="grid min-w-0 gap-3 border-t border-subtle pt-3">
          {provider ? null : (
            <ProviderField label={t`Provider ID`}>
              <ProviderInput
                value={id}
                maxLength={64}
                onChange={(event) => setId(event.target.value)}
                required
              />
            </ProviderField>
          )}
          <ProviderField label={t`Display name`}>
            <ProviderInput
              value={name}
              maxLength={128}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </ProviderField>
          <ProviderField label={t`API base URL`}>
            <ProviderInput
              type="url"
              value={baseUrl}
              placeholder="https://api.example.com/v1"
              maxLength={2048}
              onChange={(event) => setBaseUrl(event.target.value)}
              required
            />
          </ProviderField>
          <ProviderField label={t`API protocol`}>
            <Select
              aria-label={t`API protocol`}
              value={api || "inherit"}
              onValueChange={(value) => setApi(value === "inherit" ? "" : (value as CompatibleApi))}
              options={[
                ...(provider && !compatibleApis.some((item) => item === config?.api)
                  ? [{ value: "inherit", label: config?.api ?? t`Use each model’s protocol` }]
                  : []),
                ...compatibleApis.map((value) => ({ value, label: apiLabels[value] })),
              ]}
            />
          </ProviderField>
        </div>
        <ProviderModelList
          models={models}
          onChange={setModels}
          onDiscover={() => void discover()}
          discovering={discovering}
          discoveryDisabled={!api || !providerBaseUrl.safeParse(baseUrl).success || models.length >= 512}
        />
      </fieldset>
      {error && <ProviderError>{error}</ProviderError>}
      {discoveryStatus && (
        <p role="status" className="text-sm text-secondary">
          {discoveryStatus}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          size="md"
          variant="outline"
          onClick={onCancel}
          disabled={saving || discovering}
        >{t`Cancel`}</Button>
        <Button size="md" variant="solid" color="primary" type="submit" disabled={saving || discovering}>
          {saving ? t`Saving…` : t`Save`}
        </Button>
      </div>
    </form>
  );
}
