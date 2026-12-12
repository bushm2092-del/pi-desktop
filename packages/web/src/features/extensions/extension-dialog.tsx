import { useLingui } from "@lingui/react/macro";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { ExtensionState, MethodParams } from "@pi-desktop/protocol";
import { Button } from "@pi-desktop/ui/components/button";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@pi-desktop/ui/components/dialog";
import { Input, formControlClassName } from "@pi-desktop/ui/components/input";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../rpc/rpc-provider";
import { useThreads } from "../threads/queries";
import { extensionText } from "./text";

export function ExtensionDialog({
  threadId,
  pending,
  refresh,
}: {
  threadId: string;
  pending: NonNullable<ExtensionState["pending"]>;
  refresh(): void;
}) {
  const { t, i18n } = useLingui();
  const rpc = useRpc();
  const { id, dialog, expiresAt } = pending;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!expiresAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);
  const [input, setInput] = useState(dialog.kind === "editor" ? (dialog.prefill ?? "") : "");
  const title = extensionText(i18n, dialog.title);
  const thread = useThreads().data?.find((item) => item.id === threadId);
  const response = useMutation({
    mutationFn: (value: MethodParams<"extensions.respond">["value"]) =>
      rpc.request("extensions.respond", { threadId, id, value }),
    onSuccess: refresh,
  });
  const disabled = response.isPending || response.isSuccess;
  const cancel = () => {
    if (!disabled) response.mutate(null);
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) cancel();
      }}
    >
      <DialogContent className="w-[min(490px,calc(100dvw-32px))]">
        <form
          className="flex max-h-[80dvh] flex-col gap-3 overflow-y-auto p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!disabled && dialog.kind !== "select") response.mutate(dialog.kind === "confirm" ? true : input);
          }}
        >
          <DialogTitle className="break-words">{title || t`Pi extension`}</DialogTitle>
          <DialogDescription className="truncate text-sm text-tertiary">
            {t`Pi extension`}
            {thread ? ` · ${thread.title}` : ""}
            {expiresAt && ` · ${Math.max(0, Math.ceil((expiresAt - now) / 1000))}`}
          </DialogDescription>
          {dialog.kind === "confirm" && (
            <p className="text-sm whitespace-pre-wrap break-words">{extensionText(i18n, dialog.message)}</p>
          )}
          {dialog.kind === "select" && (
            <div className="flex min-h-0 flex-col gap-1 overflow-y-auto">
              {dialog.options.map((option, index) => (
                <Button
                  key={index}
                  disabled={disabled}
                  className="h-auto min-h-9 shrink-0 justify-start text-start whitespace-pre-wrap break-all"
                  onClick={() => response.mutate(option)}
                >
                  {extensionText(i18n, option)}
                </Button>
              ))}
            </div>
          )}
          {dialog.kind === "input" && (
            <Input
              autoFocus
              aria-label={title}
              placeholder={extensionText(i18n, dialog.placeholder ?? "")}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={disabled}
            />
          )}
          {dialog.kind === "editor" && (
            <textarea
              autoFocus
              aria-label={title}
              className={formControlClassName({}, "min-h-40 resize-y p-3")}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              disabled={disabled}
            />
          )}
          {response.error && <Alert variant="danger">{errorMessage(response.error)}</Alert>}
          <div className="flex justify-end gap-2">
            <Button disabled={disabled} onClick={cancel}>{t`Cancel`}</Button>
            {dialog.kind !== "select" && (
              <Button type="submit" disabled={disabled} variant="solid" color="primary">
                {dialog.kind === "confirm" ? t`Confirm` : t`Continue`}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
