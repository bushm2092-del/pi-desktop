import { randomUUID } from "node:crypto";
import type { AuthEvent, AuthPrompt } from "@earendil-works/pi-ai";
import {
  CredentialSynchronizationError,
  getAgentDir,
  SettingsManager,
} from "@earendil-works/pi-coding-agent";
import { type MethodParams, type ModelProviderAuthState } from "@pi-desktop/protocol";
import { createModelRuntime } from "../chat/models.js";
import { CoreError } from "../errors.js";
import { authenticationMethods } from "./catalog.js";

type AuthStart = MethodParams<"models.auth.start">;
type AuthAnswer = MethodParams<"models.auth.answer">;
type PendingState = Extract<ModelProviderAuthState, { status: "pending" }>;
type TerminalState = Exclude<ModelProviderAuthState, PendingState>["status"];

interface Prompt {
  view: NonNullable<PendingState["prompt"]>;
  accept(value: string): void;
}
interface Attempt {
  id: string;
  provider: string;
  controller: AbortController;
  status: ModelProviderAuthState["status"];
  prompt?: Prompt;
  challenge?: PendingState["challenge"];
  expired?: boolean;
}

function unavailable() {
  return new CoreError("Conflict", "此认证方式暂不可用", "modelAuthUnavailable");
}

function stepChanged() {
  return new CoreError("Conflict", "认证步骤已改变", "modelAuthStepChanged");
}

function busy() {
  return new CoreError("Conflict", "该供应商正在进行认证", "modelAuthInProgress");
}

export class ModelProviderAuth {
  private readonly attempts = new Map<string, Attempt>();
  private readonly activeProviders = new Set<string>();
  private readonly work = new Set<Promise<void>>();

  constructor(private readonly changed: () => void) {}

  start(owner: string, input: AuthStart) {
    const previous = this.attempts.get(owner);
    if (previous?.status === "pending" || this.activeProviders.has(input.provider)) throw busy();
    const attempt: Attempt = {
      id: input.id,
      provider: input.provider,
      controller: new AbortController(),
      status: "pending",
    };
    this.attempts.set(owner, attempt);
    this.activeProviders.add(input.provider);
    const task = this.run(attempt, input.type);
    this.work.add(task);
    void task.finally(() => this.work.delete(task)).catch(() => {});
  }

  status(owner: string, id: string): ModelProviderAuthState {
    const attempt = this.require(owner, id);
    if (attempt.status !== "pending") return { status: attempt.status };
    return { status: "pending", prompt: attempt.prompt?.view, challenge: attempt.challenge };
  }

  answer(owner: string, input: AuthAnswer) {
    const attempt = this.require(owner, input.id);
    const prompt = attempt.prompt;
    if (!prompt || prompt.view.id !== input.promptId || attempt.controller.signal.aborted)
      throw stepChanged();
    if (prompt.view.type === "select" && !prompt.view.options?.some(({ id }) => id === input.value)) {
      throw stepChanged();
    }
    if (prompt.view.type === "secret" && /[\u0000-\u001f\u007f]/u.test(input.value)) throw stepChanged();
    prompt.accept(input.value);
  }

  openUrl(owner: string, id: string) {
    const attempt = this.require(owner, id);
    if (attempt.status !== "pending" || attempt.controller.signal.aborted || !attempt.challenge)
      throw stepChanged();
    return attempt.challenge.url;
  }

  cancel(owner: string, id: string) {
    this.require(owner, id).controller.abort();
  }

  closeOwner(owner: string) {
    const attempt = this.attempts.get(owner);
    if (!attempt) return;
    this.attempts.delete(owner);
    attempt.controller.abort();
  }

  async close() {
    for (const owner of this.attempts.keys()) this.closeOwner(owner);
    await Promise.allSettled(this.work);
  }

  async logout({ provider, type }: MethodParams<"models.auth.logout">) {
    if (this.activeProviders.has(provider)) throw busy();
    this.activeProviders.add(provider);
    try {
      const runtime = await createModelRuntime();
      const credential = (await runtime.listCredentials()).find(({ providerId }) => providerId === provider);
      if (credential?.type !== type || !runtime.getProvider(provider)) throw stepChanged();
      await runtime.logout(provider, { signal: AbortSignal.timeout(15_000) });
    } catch (error) {
      if (error instanceof CoreError) throw error;
      if (!(error instanceof CredentialSynchronizationError)) {
        throw new CoreError("Conflict", "无法移除 Pi 保存的凭据", "modelAuthLogoutFailed");
      }
    } finally {
      this.activeProviders.delete(provider);
    }
    this.changed();
  }

  private require(owner: string, id: string) {
    const attempt = this.attempts.get(owner);
    if (!attempt || attempt.id !== id) throw stepChanged();
    return attempt;
  }

  async saveKey({ provider, apiKey }: MethodParams<"models.auth.saveKey">) {
    if (this.activeProviders.has(provider)) throw busy();
    this.activeProviders.add(provider);
    try {
      const signal = AbortSignal.timeout(15_000);
      const runtime = await createModelRuntime({ signal });
      if (
        !authenticationMethods(provider, runtime).some((method) => method.type === "api_key" && method.inline)
      )
        throw unavailable();
      let supplied = false;
      await runtime.login(provider, "api_key", {
        signal,
        async prompt({ type }) {
          if (type !== "secret" || supplied) throw unavailable();
          supplied = true;
          return apiKey;
        },
        notify() {},
      });
    } catch (error) {
      if (error instanceof CoreError) throw error;
      if (!(error instanceof CredentialSynchronizationError))
        throw new CoreError("Conflict", "无法保存 Pi 的 API 密钥", "modelAuthSaveFailed");
    } finally {
      this.activeProviders.delete(provider);
    }
    this.changed();
  }

  private async run(attempt: Attempt, type: AuthStart["type"]) {
    const { controller, provider } = attempt;
    const signal = controller.signal;
    const timeout = setTimeout(() => {
      attempt.expired = true;
      controller.abort();
    }, 20 * 60_000).unref();

    let status: TerminalState = "failed";
    try {
      const runtime = await createModelRuntime({ signal });
      if (
        !authenticationMethods(provider, runtime).some((method) => method.type === type && method.interactive)
      ) {
        throw unavailable();
      }

      await runtime.login(
        provider,
        type,
        {
          signal,
          prompt: (prompt) => this.prompt(attempt, prompt),
          notify: (event) => this.notify(attempt, event),
        },
        {
          getDeviceId: () => {
            const agentDir = getAgentDir();
            return SettingsManager.create(agentDir, agentDir, {
              projectTrusted: false,
            }).getOrCreateDeviceId();
          },
        },
      );
      status = "succeeded";
    } catch (error) {
      if (error instanceof CredentialSynchronizationError) status = "succeeded";
      else if (attempt.expired) status = "expired";
      else if (signal.aborted) status = "cancelled";
    } finally {
      controller.abort();
      clearTimeout(timeout);
      attempt.status = status;
      attempt.challenge = undefined;
      attempt.prompt = undefined;
      this.activeProviders.delete(provider);
      if (status === "succeeded") this.changed();
    }
  }

  private prompt(attempt: Attempt, { signal: stepSignal, ...message }: AuthPrompt): Promise<string> {
    const attemptSignal = attempt.controller.signal;
    const signal = stepSignal ? AbortSignal.any([attemptSignal, stepSignal]) : attemptSignal;
    signal.throwIfAborted();
    return new Promise((resolve, reject) => {
      const clear = () => {
        signal.removeEventListener("abort", abort);
        if (attempt.prompt === prompt) attempt.prompt = undefined;
      };
      const abort = () => {
        clear();
        reject(signal.reason);
      };
      const prompt = {
        view: {
          ...message,
          id: randomUUID(),
          options: message.type === "select" ? [...message.options] : undefined,
        },
        accept(value: string) {
          clear();
          resolve(value);
        },
      };
      attempt.prompt = prompt;
      signal.addEventListener("abort", abort, { once: true });
    });
  }

  private notify(attempt: Attempt, event: AuthEvent) {
    if (attempt.controller.signal.aborted) return;
    if (event.type !== "auth_url" && event.type !== "device_code") return;
    const url = URL.parse(event.type === "auth_url" ? event.url : event.verificationUri);
    if (url?.protocol !== "https:" || url.username || url.password) throw unavailable();
    attempt.challenge =
      event.type === "auth_url"
        ? { type: event.type, url: url.href }
        : { type: event.type, url: url.href, userCode: event.userCode };
  }
}
