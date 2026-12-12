import { SettingRow, SettingRows } from "../settings-controls";
import { RadiusSearchAction } from "./radius-search";
import { ProviderName } from "./provider-name";
import { useLingui } from "@lingui/react/macro";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { BuiltinModelProvider, CustomModelProvider, ModelProviderAuthState } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { Select } from "@pi-desktop/ui/components/select";
import { Clipboard, ExternalLink, KeyRound, UserRound } from "lucide-react";
import { errorMessage } from "@/i18n/error-message";
import { useConnectionCapabilities, useRpc } from "../../rpc/rpc-provider";
import { ExistingKeyInput, ProviderError, ProviderField, ProviderInput } from "./provider-ui";
import { authText } from "./auth-text";
import { useProviderAuthentication } from "./use-provider-authentication";

type PendingAuth = Extract<ModelProviderAuthState, { status: "pending" }>;

function AuthPrompt({
  prompt,
  disabled,
  answer,
  cancelButton,
}: {
  prompt: NonNullable<PendingAuth["prompt"]>;
  disabled: boolean;
  cancelButton: ReactNode;
  answer: (id: string, value: string) => Promise<void>;
}) {
  const { t, i18n } = useLingui();
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const message = authText(i18n, prompt.message);
  const options = prompt.options ?? [];
  const password = prompt.type === "secret" || prompt.type === "manual_code";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || sending || submitted) return;
    const form = event.currentTarget;
    const value = String(new FormData(form).get("answer") ?? "");
    setError("");
    setSending(true);
    try {
      await answer(prompt.id, value);
      form.reset();
      setSubmitted(true);
    } catch (error) {
      setError(error instanceof Error ? errorMessage(error) : t`Could not submit the sign-in step.`);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid min-w-0 gap-3">
      <fieldset className="grid min-w-0 gap-2" disabled={disabled || sending || submitted}>
        <ProviderField label={message}>
          {prompt.type === "select" ? (
            <Select
              autoFocus
              aria-label={message}
              name="answer"
              defaultValue={options[0]?.id}
              required
              options={options.map(({ id, label, description }) => ({
                value: id,
                label: description
                  ? `${authText(i18n, label)} · ${authText(i18n, description)}`
                  : authText(i18n, label),
              }))}
            />
          ) : (
            <ProviderInput
              autoFocus
              name="answer"
              type={password ? "password" : "text"}
              autoComplete={prompt.type === "secret" ? "new-password" : "off"}
              placeholder={prompt.placeholder && authText(i18n, prompt.placeholder)}
              maxLength={8192}
              required
            />
          )}
        </ProviderField>
      </fieldset>
      {error && <ProviderError>{error}</ProviderError>}
      <div className="flex justify-end gap-2">
        {cancelButton}
        <Button
          type="submit"
          size="sm"
          color="primary"
          variant="solid"
          disabled={disabled || sending || submitted}
        >
          {t`Continue`}
        </Button>
      </div>
    </form>
  );
}

function OAuthChallenge({
  challenge,
  openInBrowser,
}: {
  challenge: NonNullable<PendingAuth["challenge"]>;
  openInBrowser: () => Promise<void>;
}) {
  const { t } = useLingui();
  const native = useConnectionCapabilities().data?.nativeFolders;
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const browserLabel = (
    <>
      <ExternalLink size={15} /> {t`Open sign-in page`}
    </>
  );

  async function open() {
    setError("");
    try {
      await openInBrowser();
    } catch {
      setError(t`Could not open the sign-in page.`);
    }
  }

  async function copy(code: string) {
    setError("");
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setError(t`Could not copy the device code.`);
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      {challenge.type === "device_code" ? (
        <>
          <p className="text-sm text-secondary">{t`Enter this device code on the provider’s sign-in page.`}</p>
          <div className="flex items-center gap-2">
            <code className="rounded-lg border border-subtle bg-surface px-2.5 py-1.5 text-sm text-emphasis">
              {challenge.userCode}
            </code>
            <Button size="sm" variant="ghost" onClick={() => void copy(challenge.userCode)}>
              <Clipboard size={15} /> {copied ? t`Copied` : t`Copy code`}
            </Button>
          </div>
        </>
      ) : null}
      <div className="justify-self-start">
        {native ? (
          <Button size="sm" variant="outline" onClick={() => void open()}>
            {browserLabel}
          </Button>
        ) : (
          <Button asChild size="sm" variant="outline">
            <a href={challenge.url} rel="noreferrer" target="_blank">
              <span className="relative flex items-center gap-2">{browserLabel}</span>
            </a>
          </Button>
        )}
      </div>
      {error && <ProviderError>{error}</ProviderError>}
    </div>
  );
}

export function SignedInAccountRow({
  provider,
  disabled,
}: {
  provider: BuiltinModelProvider | CustomModelProvider;
  disabled?: boolean;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setPending(true);
    setError("");
    try {
      await rpc.request("models.auth.logout", { provider: provider.id, type: "oauth" });
      setConfirm(false);
    } catch (error) {
      setError(error instanceof Error ? errorMessage(error) : t`Could not remove the stored credential.`);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-2">
      <SettingRows>
        <SettingRow
          title={t`Account`}
          icon={<UserRound size={16} aria-hidden="true" />}
          description={<span role="status">{confirm ? t`Sign out of this provider?` : t`Signed in`}</span>}
        >
          {confirm && (
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled || pending}
              onClick={() => {
                setConfirm(false);
                setError("");
              }}
            >{t`Cancel`}</Button>
          )}
          <Button
            size="sm"
            variant={confirm ? "solid" : "ghost"}
            color={confirm ? "danger" : "secondary"}
            disabled={disabled || pending}
            onClick={confirm ? () => void signOut() : () => setConfirm(true)}
          >
            {t`Sign out`}
          </Button>
        </SettingRow>
        {provider.id === "radius" && <RadiusSearchAction disabled={disabled || pending || confirm} />}
      </SettingRows>
      {error && <ProviderError>{error}</ProviderError>}
    </div>
  );
}

export function ProviderAuthentication({
  provider,
  onBusyChange,
  keyForm,
  disabled,
}: {
  provider: BuiltinModelProvider | CustomModelProvider;
  onBusyChange?: (busy: boolean) => void;
  keyForm?: string;
  disabled?: boolean;
}) {
  const { t, i18n } = useLingui();
  const auth = useProviderAuthentication();
  const methods = provider.methods ?? [];
  const inlineKey = keyForm && methods.find((method) => method.type === "api_key" && method.inline);
  const interactiveMethods = inlineKey ? methods.filter((method) => method !== inlineKey) : methods;
  const state = auth.state?.view;
  const pending = state?.status === "pending";
  useEffect(() => {
    onBusyChange?.(pending);
  }, [onBusyChange, pending]);
  const unavailable = {
    offline: t`Sign-in is unavailable while Pi is offline.`,
    callback_host: t`Sign-in requires a loopback OAuth callback host.`,
  };
  return (
    <div className="grid min-w-0 gap-3">
      {inlineKey && (
        <div className="grid min-w-0 gap-2">
          <ProviderField label={t`API key`}>
            <ExistingKeyInput
              form={keyForm}
              configured={
                provider.stored === "api_key" ||
                !!provider.hasConfigKey ||
                provider.authSource === "models_json_key"
              }
              disabled={pending || disabled}
            />
          </ProviderField>
        </div>
      )}
      {interactiveMethods.map((method) =>
        method.type === "oauth" && provider.stored === "oauth" ? (
          <SignedInAccountRow key={method.type} provider={provider} disabled={pending || disabled} />
        ) : (
          <div key={method.type} className="flex min-h-9 min-w-0 items-center gap-3">
            {method.type === "api_key" ? (
              <KeyRound size={16} aria-hidden="true" className="shrink-0 text-secondary" />
            ) : (
              <UserRound size={16} aria-hidden="true" className="shrink-0 text-secondary" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-default">
                {method.type === "oauth" && method.subscription ? (
                  t`Sign in with an account`
                ) : (
                  <ProviderName id={provider.id}>{authText(i18n, method.label)}</ProviderName>
                )}
              </p>
              {method.type === "oauth" && (
                <p role="status" className="text-sm text-secondary">
                  {t`Not signed in`}
                </p>
              )}
              {!method.interactive && (
                <p className="text-sm text-secondary">
                  {method.type === "api_key"
                    ? t`Configure through the host environment.`
                    : method.unavailableReason
                      ? unavailable[method.unavailableReason]
                      : t`Use Pi on this computer to sign in with this method.`}
                </p>
              )}
            </div>
            {method.interactive && (
              <Button
                className="shrink-0"
                variant="outline"
                disabled={pending || disabled}
                onClick={() => void auth.start(provider.id, method.type)}
              >
                {method.type === "oauth"
                  ? t`Sign in`
                  : provider.stored === "api_key"
                    ? t`Replace key`
                    : t`Set API key`}
              </Button>
            )}
          </div>
        ),
      )}
      {!methods.length && (
        <p className="text-sm text-tertiary">{t`No interactive authentication methods available.`}</p>
      )}
      {provider.stored === "oauth" && !methods.some((method) => method.type === "oauth") && (
        <SignedInAccountRow provider={provider} disabled={pending || disabled} />
      )}
      <AuthenticationProgress auth={auth} />
    </div>
  );
}

export function AuthenticationProgress({ auth }: { auth: ReturnType<typeof useProviderAuthentication> }) {
  const { t } = useLingui();
  const state = auth.state?.view;
  const cancelButton = (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={auth.cancelling}
      onClick={() => void auth.cancel()}
    >
      {auth.cancelling ? t`Cancelling…` : t`Cancel`}
    </Button>
  );
  return (
    <>
      {state?.status === "pending" && (
        <div className="grid min-w-0 gap-3 rounded-xl border border-subtle bg-surface p-3">
          {state.challenge && (
            <OAuthChallenge
              key={state.challenge.url}
              challenge={state.challenge}
              openInBrowser={auth.openInBrowser}
            />
          )}
          {state.prompt ? (
            <AuthPrompt
              key={state.prompt.id}
              prompt={state.prompt}
              cancelButton={cancelButton}
              answer={auth.answer}
              disabled={auth.cancelling}
            />
          ) : (
            <>
              <p role="status" className="text-sm text-tertiary">
                {state.challenge ? t`Waiting for authorization…` : t`Preparing sign-in…`}
              </p>
              <div className="flex justify-end">{cancelButton}</div>
            </>
          )}
        </div>
      )}
      {state?.status === "failed" && (
        <ProviderError>
          {auth.error || t`Sign-in failed. Check your credentials or connection and try again.`}
        </ProviderError>
      )}
      {state?.status === "expired" && (
        <ProviderError>{t`Sign-in expired. Start again to continue.`}</ProviderError>
      )}
    </>
  );
}
