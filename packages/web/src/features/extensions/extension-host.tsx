import { PiOverlay, PiTerminal } from "./pi-terminal";
import { useState } from "react";
import type { ExtensionState } from "@pi-desktop/protocol";
import { useLingui } from "@lingui/react/macro";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { toast } from "@pi-desktop/ui/components/toast";
import { useRpc } from "../rpc/rpc-provider";
import { ExtensionDialog } from "./extension-dialog";
import { extensionText } from "./text";

const queryKey = ["extensions", "state"];

function useExtensionState() {
  const rpc = useRpc();
  return useQuery({ queryKey, queryFn: () => rpc.request("extensions.state", {}) }).data;
}

export function useThreadExtension(threadId?: string) {
  return useExtensionState()?.find((row) => row.threadId === threadId);
}

function Working({ state }: { state: ExtensionState }) {
  const { i18n } = useLingui();
  const { frames, intervalMs } = state.indicator ?? {};
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (!frames || frames.length < 2) return;
    const timer = setInterval(() => setIndex((n) => n + 1), Math.max(30, intervalMs ?? 100));
    return () => clearInterval(timer);
  }, [frames, intervalMs]);
  return (
    <div role="status" className="text-sm text-secondary">
      {frames?.length ? frames[index % frames.length] + " " : null}
      {extensionText(i18n, state.working ?? "")}
    </div>
  );
}

export function ExtensionHost() {
  const rpc = useRpc();
  const cache = useQueryClient();
  const { i18n } = useLingui();
  const state = useExtensionState();
  useEffect(() => {
    const offChanged = rpc.on("extensions.changed", () => {
      void cache.invalidateQueries({ queryKey });
    });
    const offNotify = rpc.on("extensions.notify", ({ message, level }) => {
      toast[level](extensionText(i18n, message));
    });
    return () => {
      offChanged();
      offNotify();
    };
  }, [rpc, cache, i18n]);
  const next = state?.find((item) => item.pending);
  const modal = state?.find((item) => item.screen);
  if (!next && modal?.screen) return <PiOverlay key={modal.screen.id} state={modal} screen={modal.screen} />;
  return next?.pending ? (
    <ExtensionDialog
      key={next.pending.id}
      threadId={next.threadId}
      pending={next.pending}
      refresh={() => void cache.invalidateQueries({ queryKey })}
    />
  ) : null;
}

export function ExtensionWidgets({
  threadId,
  below,
  running,
}: {
  threadId: string;
  below?: boolean;
  running?: boolean;
}) {
  const state = useExtensionState()?.find((item) => item.threadId === threadId);
  const { i18n } = useLingui();
  if (!state) return null;
  const lines = below ? [...state.below, ...state.footer] : [...state.header, ...state.above];
  const status = below && !state.footer.length ? state.status : [];
  return (
    <>
      {lines.length > 0 && (
        <div className="max-h-52 overflow-y-auto">
          {lines.some((line) => line.includes("\x1b")) ? (
            <PiTerminal threadId={threadId} columns={state.columns} lines={lines} />
          ) : (
            <div className="font-mono text-sm whitespace-pre-wrap break-words text-secondary">
              {lines.map((line) => extensionText(i18n, line)).join("\n")}
            </div>
          )}
        </div>
      )}
      {status.length > 0 && (
        <div role="status" className="text-sm whitespace-pre-wrap text-secondary">
          {status.map((line) => extensionText(i18n, line)).join("\n")}
        </div>
      )}
      {!below && running && state.workingVisible && (state.working || state.indicator) && <Working state={state} />}
    </>
  );
}
