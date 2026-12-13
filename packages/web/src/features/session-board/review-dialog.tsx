import { useLingui } from "@lingui/react/macro";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import type { TaskReview, MethodParams, ReviewConfig } from "@pi-desktop/protocol";
import { Dialog, DialogContent, DialogTitle, DialogCloseButton } from "@pi-desktop/ui/components/dialog";
import { Button } from "@pi-desktop/ui/components/button";
import { Input } from "@pi-desktop/ui/components/input";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../rpc/rpc-provider";
import type { ListedThread } from "../threads/queries";
import { ReviewFields, useReviewModes } from "./review-fields";

function useDecisions() {
  const { t } = useLingui();
  return {
    approved: t`Meets requirements`,
    request_changes: t`Changes needed`,
    needs_approval: t`Approval required`,
    needs_input: t`Input needed`,
    inconclusive: t`Insufficient evidence`,
  };
}

export function useReviewLabel(review?: TaskReview) {
  const { t } = useLingui();
  const modes = useReviewModes();
  const decisions = useDecisions();
  const last = review?.history.at(-1);
  if (!review) return t`Task review`;
  return {
    idle: modes[review.mode],
    reviewing: t`AI reviewing…`,
    approved: t`Approved`,
    repairing: t`Making changes`,
    waiting:
      review.mode === "human" || !last
        ? t`Awaiting human review`
        : modes[review.mode] + " · " + decisions[last.decision],
    interrupted: t`Review interrupted`,
    limit: t`Automatic fixes stopped`,
  }[review.phase];
}

export function ReviewDialog({ thread, onClose }: { thread: ListedThread; onClose: () => void }) {
  const { t, i18n } = useLingui();
  const rpc = useRpc();
  const review = thread.review;
  const label = useReviewLabel(review);
  const decisions = useDecisions();
  const [draft, setDraft] = useState<ReviewConfig>();
  const [text, setText] = useState("");
  const mutation = useMutation({
    mutationFn: (action: MethodParams<"threads.review">["action"]) =>
      rpc.request("threads.review", { id: thread.id, revision: review?.revision ?? null, action }),
    onSuccess: onClose,
  });
  const busy = review?.phase === "reviewing" || review?.phase === "repairing";
  const locked = busy || !!thread.running || mutation.isPending;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100vw-2rem))] overflow-y-auto"
      >
        <div className="flex flex-col gap-4 p-5">
          <DialogTitle className="pe-8 text-lg font-semibold">{label}</DialogTitle>
          <DialogCloseButton aria-label={t`Close`} />
          <ReviewFields disabled={locked} value={draft ?? review ?? { mode: "manual" }} onChange={setDraft} />
          {review?.problem && (
            <p role="alert" className="text-sm text-secondary">
              {
                {
                  timeout: t`Review timed out. Try again or check the task manually.`,
                  invalid: t`The model returned an invalid verdict. Try again or choose another model.`,
                  size: t`The task exceeds the review context limit. Check it manually.`,
                  failed: t`Review failed. Check the model and task, then retry.`,
                }[review.problem]
              }
            </p>
          )}
          {review?.history
            .slice()
            .reverse()
            .map((item, index) => (
              <section
                key={item.at}
                className="flex flex-col gap-1 border-t border-subtle pt-3 text-sm break-words"
              >
                <div className="text-xs text-secondary">
                  {item.model?.id} · {i18n.date(item.at, { dateStyle: "short", timeStyle: "short" })}
                </div>
                <strong>{decisions[item.decision]}</strong>
                <p>{item.summary}</p>
                {item.evidence && <p className="text-secondary">{item.evidence}</p>}
                {item.correction && <p>{item.correction}</p>}
                {!index && item.decision === "request_changes" && item.correction && !locked && !draft && (
                  <Button
                    className="self-start"
                    onClick={() => setText(item.correction)}
                  >{t`Use suggested changes`}</Button>
                )}
              </section>
            ))}
          {mutation.error && (
            <p role="alert" className="text-sm">
              {errorMessage(mutation.error)}
            </p>
          )}
          {!draft && review && review.mode !== "manual" && !locked && (
            <Input
              maxLength={4000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label={t`Changes to make`}
              placeholder={t`Changes to make`}
            />
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {draft ? (
              <Button
                variant="solid"
                color="primary"
                disabled={locked}
                onClick={() => mutation.mutate({ kind: "configure", config: draft })}
              >{t`Save`}</Button>
            ) : busy ? (
              <Button
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ kind: "stop" })}
              >{t`Stop`}</Button>
            ) : (
              review &&
              review.mode !== "manual" &&
              !locked && (
                <>
                  {review.mode !== "human" && thread.board?.column !== "paused" && (
                    <Button onClick={() => mutation.mutate({ kind: "run" })}>{t`Run review`}</Button>
                  )}
                  <Button
                    variant="outline"
                    disabled={
                      !text.trim() || text.trim().startsWith("/") || thread.board?.column === "paused"
                    }
                    onClick={() => mutation.mutate({ kind: "return", text })}
                  >{t`Request changes`}</Button>
                  <Button
                    variant="solid"
                    color="primary"
                    onClick={() => mutation.mutate({ kind: "approve" })}
                  >{t`Approve`}</Button>
                </>
              )
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
