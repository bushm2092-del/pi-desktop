import { ProviderName } from "./provider-name";
import { useLingui } from "@lingui/react/macro";
import type { BuiltinModelProvider } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { ListField, ListFieldAction } from "@pi-desktop/ui/components/list-field";
import { ChevronRightIcon } from "@pi-desktop/ui/components/icons";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { UserRound, KeyRound, Cable } from "lucide-react";
import { useEffect, useState } from "react";
import { CustomProviderForm } from "./custom-provider-form";
import { AuthenticationProgress } from "./provider-authentication";
import { ProviderKeyForm } from "./provider-key-form";
import { ProviderPicker } from "./provider-picker";
import { useProviderAuthentication } from "./use-provider-authentication";

type Method = "oauth" | "api_key" | "custom";
type Step = "method" | "provider" | "key" | "auth" | "custom";

export function AddProviderForm({
  providers,
  allowCustom,
  revision,
  onDone,
}: {
  providers: BuiltinModelProvider[];
  allowCustom: boolean;
  revision: string;
  onDone: (provider?: string) => void;
}) {
  const { t } = useLingui();
  const [step, setStep] = useState<Step>("method");
  const [method, setMethod] = useState<Method>();
  const [selected, setSelected] = useState<BuiltinModelProvider>();
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const auth = useProviderAuthentication();
  const status = auth.state?.view.status;
  const supports = (p: BuiltinModelProvider, type: Method) =>
    p.methods.some((m) => m.type === type && m.interactive);
  const choices = [
    {
      id: "oauth",
      icon: UserRound,
      label: t`Sign in with an account`,
      enabled: providers.some((p) => supports(p, "oauth")),
    },
    {
      id: "api_key",
      icon: KeyRound,
      label: t`Use an API key`,
      enabled: providers.some((p) => supports(p, "api_key")),
    },
    { id: "custom", icon: Cable, label: t`Custom model API`, enabled: allowCustom },
  ] as const;

  function back() {
    if (busy || auth.cancelling) return;
    if (step === "auth" && status === "pending") void auth.cancel();
    else if (step === "method") onDone();
    else setStep(step === "provider" || step === "custom" ? "method" : "provider");
  }

  useEffect(() => {
    if (step !== "auth") return;
    if (status === "succeeded" && selected) onDone(selected.id);
    if (status === "cancelled") setStep("provider");
  }, [step, status, selected, onDone]);

  function chooseProvider(provider: BuiltinModelProvider) {
    if (method !== "api_key" && method !== "oauth") return;
    setSelected(provider);
    if (method === "api_key" && provider.methods.some((m) => m.type === method && m.inline)) {
      setStep("key");
    } else {
      setStep("auth");
      void auth.start(provider.id, method);
    }
  }

  const title =
    step === "method"
      ? t`Add provider`
      : step === "provider"
        ? t`Select a provider`
        : step === "custom"
          ? t`Custom model API`
          : selected && <ProviderName id={selected.id}>{selected.name}</ProviderName>;
  return (
    <section className="grid min-w-0 gap-3">
      <header className="flex items-center gap-1">
        <IconButton size="sm" aria-label={t`Back`} disabled={busy || auth.cancelling} onClick={back}>
          <ChevronRightIcon className="rotate-180" />
        </IconButton>
        <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-secondary">{title}</h3>
      </header>
      {step === "method" && (
        <ListField radius="xl">
          {choices.map((item) => (
            <ListFieldAction
              key={item.id}
              icon={<item.icon size={16} />}
              disabled={!item.enabled}
              onClick={() => {
                setMethod(item.id);
                setSearch("");
                setStep(item.id === "custom" ? "custom" : "provider");
              }}
            >
              <span className="flex-1 text-start">{item.label}</span>
              <ChevronRightIcon className="text-tertiary" />
            </ListFieldAction>
          ))}
        </ListField>
      )}
      {step === "provider" && method && (
        <ProviderPicker
          providers={providers.filter((p) => supports(p, method))}
          search={search}
          onSearch={setSearch}
          onPick={chooseProvider}
        />
      )}
      {step === "key" && selected && (
        <ProviderKeyForm id={selected.id} saving={busy} onSaving={setBusy} onSaved={onDone} />
      )}
      {step === "auth" && selected && (
        <>
          <AuthenticationProgress auth={auth} />
          {(status === "failed" || status === "expired") && (
            <Button variant="outline" onClick={() => chooseProvider(selected)}>{t`Retry`}</Button>
          )}
        </>
      )}
      {step === "custom" && (
        <CustomProviderForm revision={revision} onBusyChange={setBusy} onDone={onDone} onCancel={back} />
      )}
    </section>
  );
}
