import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { Eye, EyeOff } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import { ProviderError, ProviderField, ProviderInput } from "./provider-ui";

export function ProviderKeyForm({
  id,
  saving,
  onSaving,
  onSaved,
}: {
  id: string;
  saving: boolean;
  onSaving: (value: boolean) => void;
  onSaved: (id: string) => void;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const input = useRef<HTMLInputElement>(null);
  const [filled, setFilled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const apiKey = String(new FormData(event.currentTarget).get("key") ?? "");
    if (!apiKey.trim() || /[\u0000-\u001f\u007f]/u.test(apiKey)) {
      setError(t`Enter an API key without control characters.`);
      return;
    }
    onSaving(true);
    setError("");
    try {
      await rpc.request("models.auth.saveKey", { provider: id, apiKey });
      onSaved(id);
    } catch (cause) {
      setError(errorMessage(cause instanceof Error ? cause : new Error()));
    } finally {
      onSaving(false);
    }
  }
  return (
    <form onSubmit={save} className="grid gap-3 rounded-xl border border-default bg-surface p-4">
      <ProviderField label={t`API key`}>
        <ProviderInput
          autoFocus
          ref={input}
          size="lg"
          onChange={(event) => {
            setFilled(Boolean(event.target.value.trim()));
            setError("");
          }}
          required
          name="key"
          maxLength={8192}
          autoComplete="new-password"
          type={visible ? "text" : "password"}
          disabled={saving}
          placeholder={t`Enter API key`}
          endSlot={
            <IconButton
              aria-label={visible ? t`Hide API key` : t`Show API key`}
              size="xs"
              onClick={() => {
                setVisible(!visible);
                input.current?.focus();
              }}
            >
              {visible ? <EyeOff /> : <Eye />}
            </IconButton>
          }
        />
      </ProviderField>
      {error && <ProviderError>{error}</ProviderError>}
      <Button
        className="justify-self-end"
        color="primary"
        variant="solid"
        type="submit"
        disabled={saving || !filled}
      >
        {saving ? t`Saving…` : t`Save key`}
      </Button>
    </form>
  );
}
