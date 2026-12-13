import { randomUUID } from "node:crypto";
import type { BoardColumn, MethodParams, ModelSelection, TaskReview } from "@pi-desktop/protocol";
import type { Chat } from "../chat/chat.js";
import type { ChatHost } from "../chat/thread-runtimes.js";
import { getThreadModel } from "../chat/models.js";
import { CoreError } from "../errors.js";
import type { Sessions } from "../sessions/sessions.js";
import { evaluate, ReviewError } from "./reviewer.js";

function conflict(): never {
  throw new CoreError("Conflict", "任务已变更", "boardPlacementChanged");
}

export class TaskReviews {
  private jobs = new Map<string, AbortController>();
  private pending = new Set<Promise<void>>();
  private closing = false;

  constructor(
    private sessions: Sessions,
    private chat: Chat,
    private changed: () => void,
    private browserEnabled: () => boolean,
  ) {}

  private save(id: string, column: BoardColumn, state: TaskReview) {
    const review = {
      ...state,
      problem: state.phase === "interrupted" ? state.problem : undefined,
      revision: randomUUID(),
    };
    this.sessions.placeOnBoard(id, { column }, review);
    this.changed();
    return review;
  }

  cancel(id: string) {
    const job = this.jobs.get(id);
    if (!job) return;
    this.jobs.delete(id);
    job.abort();
    const { board, review } = this.sessions.require(id);
    if (board && review?.phase === "reviewing")
      this.save(id, board.column, { ...review, phase: "interrupted" });
  }

  async close() {
    this.closing = true;
    for (const id of this.jobs.keys()) this.cancel(id);
    await Promise.allSettled(this.pending);
  }

  begin(id: string, correctionRevision?: string) {
    const { review, board } = this.sessions.require(id);
    if (correctionRevision && (this.closing || review?.revision !== correctionRevision)) conflict();
    if (!correctionRevision) this.cancel(id);
    if (!board || board.column === "paused" || !review || review.mode === "manual") return;
    return this.save(id, "doing", {
      ...review,
      phase: correctionRevision ? "repairing" : "idle",
      attempts: correctionRevision ? review.attempts + 1 : 0,
    }).revision;
  }

  settled(id: string, revision: string, host: ChatHost, successful: boolean, model?: ModelSelection) {
    const { review, board, archived } = this.sessions.require(id);
    if (!board || archived || review?.revision !== revision) return;
    if (!successful || this.closing) {
      if (review.phase === "repairing") this.save(id, "doing", { ...review, phase: "interrupted" });
      return;
    }
    if (review.mode === "human") this.save(id, "review", { ...review, phase: "waiting" });
    else this.start(id, review, host, model);
  }

  async act({ id, revision, action }: MethodParams<"threads.review">, host: ChatHost) {
    const thread = this.sessions.require(id);
    const { board, review } = thread;
    if (!board || thread.archived || (review?.revision ?? null) !== revision) conflict();
    if (action.kind === "stop") {
      if (review?.phase === "repairing") await this.chat.stop(id);
      else this.cancel(id);
      return;
    }
    this.chat.assertIdle(id);
    if (action.kind === "configure") {
      this.cancel(id);
      this.save(id, board.column, {
        ...action.config,
        attempts: 0,
        phase: "idle",
        revision: "",
        history: review?.history ?? [],
      });
      return;
    }
    if (!review || review.mode === "manual" || review.phase === "reviewing") conflict();
    if (action.kind === "run") {
      const last = this.chat
        .messages(id)
        .filter((m) => m.role !== "extension")
        .at(-1);
      if (
        board.column === "paused" ||
        !last ||
        last.role !== "assistant" ||
        last.status !== "done" ||
        review.mode === "human"
      )
        conflict();
      this.start(id, { ...review, attempts: 0 }, host);
    } else if (action.kind === "approve") {
      this.save(id, "done", { ...review, phase: "approved" });
    } else {
      if (board.column === "paused" || action.text.startsWith("/")) conflict();
      const prepared = await this.chat.prepare({ threadId: id, text: action.text }, host, review.revision);
      void prepared.start();
    }
  }

  private start(id: string, state: TaskReview, host: ChatHost, executor?: ModelSelection) {
    const review = this.save(id, "review", { ...state, phase: "reviewing" });
    const controller = new AbortController();
    this.jobs.set(id, controller);
    const job = this.run(id, review, host, controller, executor)
      .catch((error) => console.error("Task review failed", error))
      .finally(() => {
        if (this.jobs.get(id) === controller) this.jobs.delete(id);
        this.pending.delete(job);
      });
    this.pending.add(job);
  }

  private async run(
    id: string,
    review: TaskReview,
    host: ChatHost,
    controller: AbortController,
    executor?: ModelSelection,
  ) {
    const thread = this.sessions.require(id);

    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(180_000)]);
    try {
      const messages = this.chat.messages(id);
      const entryId = messages.filter((m) => m.role === "assistant").at(-1)?.entryId;
      const model = review.model ?? executor ?? (await getThreadModel(thread));
      if (!model) throw new Error("No review model");
      const verdict = await evaluate(
        thread,
        messages,
        review,
        model,
        signal,
        this.browserEnabled() ? host.browser : undefined,
      );
      signal.throwIfAborted();
      const current = this.sessions.require(id);
      if (current.review?.revision !== review.revision || current.archived) return;
      this.chat.assertIdle(id);
      if (
        this.chat
          .messages(id)
          .filter((m) => m.role === "assistant")
          .at(-1)?.entryId !== entryId
      )
        conflict();
      const previous = review.history.at(-1);
      const repeated = review.attempts > 0 && previous?.correction.trim() === verdict.correction.trim();
      review.history = [
        ...review.history,
        { ...verdict, model: { id: model.id, provider: model.provider }, entryId, at: Date.now() },
      ].slice(-10);
      if (review.mode === "auto" && verdict.decision === "approved") {
        this.save(id, "done", { ...review, phase: "approved" });
      } else if (review.mode === "auto" && verdict.decision === "request_changes") {
        if (review.attempts >= 3 || repeated) {
          this.save(id, "review", { ...review, phase: "limit" });
          return;
        }
        review = this.save(id, "review", review);
        const text =
          "请在原任务范围内解决以下问题并验证结果。不要执行发布、提交、推送、删除或其他需要授权的操作。\n\n" +
          verdict.correction;
        const prepared = await this.chat.prepare({ threadId: id, text }, host, review.revision);
        void prepared.start();
      } else this.save(id, "review", { ...review, phase: "waiting" });
    } catch (error) {
      if (!controller.signal.aborted && this.sessions.require(id).review?.revision === review.revision) {
        const problem = signal.aborted ? "timeout" : error instanceof ReviewError ? error.reason : "failed";
        this.save(id, "review", { ...review, phase: "interrupted", problem });
      }
    }
  }
}
