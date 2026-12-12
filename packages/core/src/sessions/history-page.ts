import type { SessionManager } from "@earendil-works/pi-coding-agent";
import {
  parsePromptReferenceText,
  splitConversationQuotes,
  type Message,
  type MethodParams,
  type MethodResult,
} from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import { messageText, sessionHistory, userSource } from "./history.js";

type Request = MethodParams<"threads.history">;
type Page = MethodResult<"threads.history">;
type Summary = Page["earlier"][number];

function excerpt(value: string, size: number) {
  const text = value
    .trimStart()
    .slice(0, size + 1)
    .trimEnd();
  return text.length > size ? text.slice(0, size).trimEnd() + "…" : text;
}

function promptPreview(text: string) {
  return excerpt(parsePromptReferenceText(splitConversationQuotes(text).text).text, 160);
}

// Page boundaries are user turns, never individual tool results. A cursor must
// belong to the active branch even when the session still stores an old branch.
function pageRange({ from, limit }: Request, starts: number[], length: number, cursorAt: number) {
  const start = from ? starts.indexOf(cursorAt) : Math.max(0, starts.length - limit);
  if (start < 0) throw new CoreError("NotFound", "消息已不存在", "messageNotFound");
  return { start, first: start === 0 ? 0 : starts[start], end: starts[start + limit] ?? length };
}

export function historyPage(params: Request, manager?: SessionManager): Page {
  if (!manager) return { messages: [], earlier: [] };
  const entries = manager.getBranch();
  const starts: number[] = [];
  let cursorAt = -1;
  for (const [index, entry] of entries.entries()) {
    if (entry.type !== "message" || entry.message.role !== "user") continue;
    starts.push(index);
    if (entry.id === params.from) cursorAt = index;
  }
  const { start, first, end } = pageRange(params, starts, entries.length, cursorAt);
  const earlier: Summary[] = [];
  // Only the tail request includes the navigator index. Do not project tools,
  // images, reasoning or file changes for turns outside the requested window.
  if (!params.from) {
    for (let i = 0; i < first; i++) {
      const entry = entries[i];
      if (entry.type !== "message") continue;
      const message = entry.message;
      if (message.role === "user") {
        earlier.push({
          id: `${params.threadId}:${earlier.length + 1}:user`,
          entryId: entry.id,
          prompt: promptPreview(userSource(manager, entry.parentId, message.content)),
          createdAt: message.timestamp,
          lastAt: message.timestamp,
        });
      } else {
        const turn = earlier.at(-1);
        if (!turn) continue;
        if (message.role === "assistant") {
          if (!turn.replyEntryId) turn.lastAt = message.timestamp;
          turn.replyEntryId = entry.id;
          if ((turn.response?.length ?? 0) < 240) {
            const text = messageText(message.content);
            if (text) turn.response = excerpt([turn.response, text].filter(Boolean).join("\n\n"), 240);
          }
        } else if (message.role === "toolResult") turn.replyEntryId = entry.id;
      }
    }
  }
  const { messages } = sessionHistory(params.threadId, manager, entries.slice(first, end), start);
  return { messages, earlier };
}

export function liveHistoryPage(params: Request, messages: Message[]): Page {
  const starts: number[] = [];
  let cursorAt = -1;
  for (const [index, message] of messages.entries()) {
    if (message.role !== "user") continue;
    starts.push(index);
    if ((message.entryId ?? message.id) === params.from) cursorAt = index;
  }
  const { first, end } = pageRange(params, starts, messages.length, cursorAt);
  const earlier: Summary[] = [];
  if (!params.from) {
    for (const index of starts) {
      if (index >= first) break;
      const user = messages[index];
      const next = messages[index + 1];
      const reply = next?.role === "assistant" ? next : undefined;
      earlier.push({
        id: user.id,
        entryId: user.entryId ?? user.id,
        replyEntryId: reply?.entryId,
        prompt: promptPreview(user.content),
        response: reply && excerpt(reply.content, 240),
        createdAt: user.createdAt,
        lastAt: reply?.createdAt ?? user.createdAt,
      });
    }
  }
  return { messages: messages.slice(first, end), earlier };
}
