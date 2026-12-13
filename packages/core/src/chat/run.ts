import type { AgentSession, AgentSessionEvent, SessionManager } from "@earendil-works/pi-coding-agent";
import {
  chatImageSchema,
  type ChatImage,
  type Message,
  type MethodParams,
  type NotificationParams,
  type ToolActivity,
} from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import { messageText, sessionHistory, turnMessage } from "../sessions/history.js";
import { PROMPT_SOURCE_ENTRY, promptSource } from "../sessions/prompt-source.js";
import { ChatTurn } from "./chat-turn.js";
import { RunQueue } from "./run-queue.js";

export interface ChatEvents {
  boardChanged(): void;
  started(event: NotificationParams<"chat.started">): void;
  delta(event: { threadId: string; messageId: string; offset: number; delta: string }): void;
  reasoning(event: NotificationParams<"chat.reasoning">): void;
  tool(event: { threadId: string; messageId: string; tool: ToolActivity }): void;
  lifecycle(event: NotificationParams<"chat.lifecycle">): void;
  contentReplaced(event: NotificationParams<"chat.contentReplaced">): void;
  finished(event: NotificationParams<"chat.finished">): void;
}

type QueueMode = MethodParams<"chat.enqueue">["mode"];
type Prompt = { prompt: string; source: string; images?: ChatImage[] };

export class ChatRun {
  private before: Message[];
  private turn: number;
  private current: ChatTurn;
  private currentSource?: string;
  private receivedUser = false;
  private awaitingTurnStart = false;
  private delivered = 0;
  private stopped = false;
  private drained = false;

  get completed() {
    return this.drained && !this.stopped;
  }
  private running = false;
  private accepting = true;
  private stoppedPromise?: Promise<void>;
  private markReady!: () => void;
  private readonly ready = new Promise<void>((resolve) => {
    this.markReady = resolve;
  });
  private submissions = Promise.resolve();
  private readonly operations = new Set<Promise<void>>();
  private readonly queue = new RunQueue();
  private readonly promptSources: Record<QueueMode, Prompt[]> = { steer: [], followUp: [] };
  private complete!: () => void;
  readonly done = new Promise<void>((resolve) => {
    this.complete = resolve;
  });

  constructor(
    private readonly threadId: string,
    private readonly input: Prompt,
    private readonly manager: SessionManager,
    private readonly events: ChatEvents,
  ) {
    const { messages, turn } = sessionHistory(threadId, manager);
    this.before = messages;
    this.turn = turn + 1;
    this.currentSource = input.source !== input.prompt ? input.source : undefined;
    this.current = this.createTurn(input.source, input.images);
  }

  private createTurn(text: string, images?: ChatImage[], timestamp?: number) {
    const user = turnMessage(this.threadId, this.turn, "user", text, "done", timestamp);
    if (images?.length) user.images = images;
    return new ChatTurn(user, this.turn, this.manager.getCwd(), this.events);
  }

  get messages() {
    const { userMessage, assistantMessage } = this.accepted;
    return [...this.before, userMessage, assistantMessage];
  }

  get accepted() {
    return this.current.accepted;
  }

  discard() {
    this.accepting = false;
    this.markReady();
    this.complete();
  }

  stop(session?: AgentSession) {
    this.stopped = true;
    if (session && this.running && !this.stoppedPromise) {
      this.current.lifecycle.stopping();
      session.clearQueue();
      this.stoppedPromise = session.abort();
    }
    return this.stoppedPromise;
  }

  enqueue(session: AgentSession, mode: QueueMode, input: Prompt & { preview: string }) {
    const accepted = this.submissions.then(async () => {
      await this.ready;
      if (this.stopped || !this.accepting || !session.isStreaming) {
        throw new CoreError("Conflict", "生成已结束，请重新发送消息", "chatGenerationEnded");
      }

      const sources = this.promptSources[mode];
      const hasSource = input.source !== input.prompt;
      if (hasSource) sources.push(input);
      const removeSource = () => {
        const index = sources.indexOf(input);
        if (index !== -1) sources.splice(index, 1);
      };
      return new Promise<void>((resolve, reject) => {
        const operation = session
          .prompt(input.prompt, {
            streamingBehavior: mode,
            images: input.images?.map((image) => ({ type: "image", ...image })),
            preflightResult: (disposition) => {
              if (disposition === "handled") removeSource();
              if (this.stopped) {
                session.clearQueue();
                removeSource();
                if (disposition === "started") void session.abort();
                reject(new CoreError("Conflict", "生成已结束，请重新发送消息", "chatGenerationEnded"));
              } else {
                if (disposition === "queued") {
                  this.queue.accept(mode, input.preview, input.images?.length ?? 0);
                  this.current.lifecycle.queue(this.queue.snapshot);
                }
                resolve();
              }
            },
          })
          .catch((error: unknown) => {
            removeSource();
            reject(error);
          });
        this.operations.add(operation);
        void operation.then(() => this.operations.delete(operation));
      });
    });
    this.submissions = accepted.catch(() => {});
    return accepted;
  }

  async execute(session: AgentSession) {
    this.events.started({ threadId: this.threadId, ...this.accepted });
    const unsubscribe = session.subscribe((event) => this.onEvent(event));
    let failed = false;
    try {
      if (!this.stopped) {
        this.running = true;
        await session.prompt(this.input.prompt, {
          images: this.input.images?.map((image) => ({ type: "image", ...image })),
        });
      }
    } catch {
      failed = true;
    } finally {
      this.markReady();
      try {
        let pending: Promise<void>;
        do {
          pending = this.submissions;
          await pending;
          await Promise.all(this.operations);
        } while (pending !== this.submissions);
        this.accepting = false;
        this.drained = !failed && !session.pendingMessageCount;
        if (session.pendingMessageCount) session.clearQueue();
      } finally {
        this.running = false;
        unsubscribe();
      }
    }
    const { messages } = sessionHistory(this.threadId, this.manager);
    return this.current.finish(messages, { stopped: this.stopped, failed: failed && this.delivered === 0 });
  }

  private onEvent(event: AgentSessionEvent) {
    if (event.type === "queue_update") {
      this.queue.sync(event.steering, event.followUp);
      this.current.lifecycle.queue(this.queue.snapshot);
      return;
    }
    if (event.type === "turn_start" && this.receivedUser) {
      // Pi can deliver a queued user message between turn_start and the next assistant response.
      this.awaitingTurnStart = true;
      return;
    }
    if (event.type === "message_start" && event.message.role === "user") {
      if (this.receivedUser) this.startNextTurn(event.message);
      this.receivedUser = true;
      this.markReady();
    }
    if (event.type === "message_start" && event.message.role === "assistant" && this.awaitingTurnStart) {
      this.awaitingTurnStart = false;
      this.current.observe({ type: "turn_start" });
    }
    if (event.type === "message_end" && event.message.role === "user" && this.currentSource !== undefined) {
      // Pi notifies listeners just before persisting this message.
      this.manager.appendCustomEntry(
        PROMPT_SOURCE_ENTRY,
        promptSource(this.currentSource, messageText(event.message.content)),
      );
    }
    this.current.observe(event);
  }

  private startNextTurn(message: { content: Parameters<typeof messageText>[0]; timestamp: number }) {
    const { threadId, current } = this;
    const history = sessionHistory(threadId, this.manager).messages;
    const { assistantMessage } = current.accepted;
    const finished = current.hasAssistant ? current.finish(history) : undefined;
    this.before = finished
      ? history.map((item) => (item.id === finished.message.id ? finished.message : item))
      : history;
    this.turn++;
    this.delivered++;
    const text = messageText(message.content);
    this.currentSource = this.consumeSource(text);
    const images =
      typeof message.content === "string"
        ? undefined
        : message.content.flatMap((block) => {
            if (block.type !== "image") return [];
            const parsed = chatImageSchema.safeParse(block);
            return parsed.success ? [parsed.data] : [];
          });
    this.current = this.createTurn(this.currentSource ?? text, images, message.timestamp);
    if (finished) this.events.finished({ threadId, ...finished, continues: true });
    this.events.started({
      threadId,
      ...this.accepted,
      replacesAssistantId: finished ? undefined : assistantMessage.id,
    });
    this.awaitingTurnStart = false;
    this.current.observe({ type: "turn_start" });
    this.current.lifecycle.queue(this.queue.snapshot);
  }

  private consumeSource(text: string) {
    for (const mode of ["steer", "followUp"] as const) {
      const queue = this.promptSources[mode];
      const index = queue.findIndex(
        ({ prompt, images }) => text === prompt || (images?.length && text.startsWith(prompt + "\n\n")),
      );
      if (index !== -1) return queue.splice(index, 1)[0].source;
    }
  }
}
