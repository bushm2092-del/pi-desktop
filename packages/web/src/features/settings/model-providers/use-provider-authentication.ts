import { useEffect, useRef, useState } from "react";
import type { MethodParams, ModelProviderAuthState } from "@pi-desktop/protocol";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";

import { useRadiusSearch } from "./radius-search";

type AuthType = MethodParams<"models.auth.start">["type"];

interface Attempt {
  provider: string;
  id: string;
  type: AuthType;
  timer?: ReturnType<typeof setTimeout>;
}

export function useProviderAuthentication() {
  const radiusSearch = useRadiusSearch();
  const rpc = useRpc();
  const active = useRef<Attempt>(null);
  const [state, setState] = useState<{ id: string; type: AuthType; view: ModelProviderAuthState }>();
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  function stopPolling(attempt: Attempt) {
    clearTimeout(attempt.timer);
    active.current = null;
  }

  useEffect(
    () => () => {
      const attempt = active.current;
      if (!attempt) return;
      stopPolling(attempt);
      void rpc.request("models.auth.cancel", { id: attempt.id }).catch(() => {});
    },
    [rpc],
  );

  function failed(attempt: Attempt, error: unknown) {
    if (active.current !== attempt) return;
    stopPolling(attempt);
    setState({ ...attempt, view: { status: "failed" } });
    setError(error instanceof Error ? errorMessage(error) : "");
    setCancelling(false);
    void rpc.request("models.auth.cancel", { id: attempt.id }).catch(() => {});
  }

  async function poll(attempt: Attempt) {
    if (active.current !== attempt) return;
    try {
      const view = await rpc.request("models.auth.status", { id: attempt.id });
      if (active.current !== attempt) return;
      setState({ ...attempt, view });
      if (view.status === "pending") attempt.timer = setTimeout(() => void poll(attempt), 500);
      else {
        if (view.status === "succeeded" && attempt.provider === "radius" && attempt.type === "oauth") {
          radiusSearch.request();
        }
        stopPolling(attempt);
        setCancelling(false);
      }
    } catch (error) {
      failed(attempt, error);
    }
  }

  async function start(provider: string, type: AuthType) {
    if (active.current) return;
    const attempt: Attempt = { id: crypto.randomUUID(), provider, type };
    active.current = attempt;
    setState({ ...attempt, view: { status: "pending" } });
    setError("");
    try {
      await rpc.request("models.auth.start", { id: attempt.id, provider, type });
      void poll(attempt);
    } catch (error) {
      failed(attempt, error);
    }
  }

  async function cancel() {
    const attempt = active.current;
    if (!attempt) return;
    setCancelling(true);
    try {
      await rpc.request("models.auth.cancel", { id: attempt.id });
    } catch (error) {
      failed(attempt, error);
    }
  }

  async function openInBrowser() {
    const attempt = active.current;
    if (attempt) await rpc.request("models.auth.open", { id: attempt.id });
  }

  async function answer(promptId: string, value: string) {
    const attempt = active.current;
    if (attempt) await rpc.request("models.auth.answer", { id: attempt.id, promptId, value });
  }

  return { state, error, cancelling, start, cancel, answer, openInBrowser };
}
