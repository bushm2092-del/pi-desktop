import type { SessionManager } from "@earendil-works/pi-coding-agent";
import {
  chatImageSchema,
  parsePromptReferenceText,
  type Message,
  type ToolActivity,
} from "@pi-desktop/protocol";
import { projectAssistantContent } from "./assistant-content.js";
import { addMessageUsage } from "./message-usage.js";
import { finishedToolStatus, toolFields } from "./tool-status.js";

import { PROMPT_SOURCE_ENTRY, readPromptSource } from "./prompt-source.js";

export const NEW_THREAD_TITLE = "新聊天";

export function titleFromText(text: string) {
  const { text: normalized, mentions } = parsePromptReferenceText(text.trim());
  const crossing = mentions.find(({ from, to }) => from < 60 && to > 60);
  const end = crossing ? crossing.from || crossing.to : 60;
  let title = "";
  let cursor = 0;
  for (const { from, to } of mentions) {
    if (to > end) break;
    title += normalized.slice(cursor, from).replace(/\s+/gu, " ") + normalized.slice(from, to);
    cursor = to;
  }
  return (title + normalized.slice(cursor, end).replace(/\s+/gu, " ")).trim() || NEW_THREAD_TITLE;
}

export function messageText(content: string | readonly { type: string; text?: string }[]) {
  return typeof content === "string"
    ? content
    : content.flatMap((block) => (block.type === "text" && block.text ? [block.text] : [])).join("\n\n");
}

export function turnMessage(
  threadId: string,
  turn: number,
  role: Message["role"],
  content: string,
  status: Message["status"],
  createdAt = Date.now(),
): Message {
  return { id: `${threadId}:${turn}:${role}`, threadId, role, content, status, createdAt };
}

export function userSource(manager: SessionManager, parentId: string | null, content: Parameters<typeof messageText>[0]) {
  const parent = parentId ? manager.getEntry(parentId) : undefined;
  const text = messageText(content);
  return parent?.type === "custom" && parent.customType === PROMPT_SOURCE_ENTRY
    ? readPromptSource(parent.data, text)
    : text;
}

/** Project the active branch for the text UI, folding successive tool-assisted answers into their turn. */
export function sessionHistory(threadId: string, manager: SessionManager, entries = manager.getBranch(), turnOffset = 0) {
  const messages: Message[] = [];
  let turn = turnOffset;
  let assistantOrder = 0;
  const cwd = manager.getCwd();

  for (const entry of entries) {
    if (entry.type === "custom_message") {
      if (!entry.display) continue;
      const content = messageText(entry.content);
      const images = Array.isArray(entry.content) ? entry.content.flatMap(block => {
        const parsed = chatImageSchema.safeParse(block);
        return parsed.success ? [parsed.data] : [];
      }) : [];
      if (content || images.length) messages.push({
        id: threadId + ":extension:" + entry.id, entryId: entry.id, threadId, role: "extension",
        customType: entry.customType, content, images, createdAt: entryTime(entry.timestamp, 0), status: "done",
      });
      continue;
    }
    if (entry.type === "compaction") {
      const last = messages.at(-1);
      if (last) {
        if (last.role === "assistant") last.compaction = "done";
        const timestamp = Date.parse(entry.timestamp);
        (last.compactionPoints ??= []).push({
          id: entry.id,
          offset: last.role === "assistant" ? last.content.length : 0,
          order: last.role === "assistant" ? assistantOrder++ : 0,
          createdAt: Number.isFinite(timestamp) ? timestamp : undefined,
          tokensBefore:
            Number.isFinite(entry.tokensBefore) && entry.tokensBefore >= 0 ? entry.tokensBefore : undefined,
        });
      }
      continue;
    }
    if (entry.type !== "message") continue;
    const message = entry.message;
    if (message.role === "user") {
      assistantOrder = 0;
      const user = turnMessage(
        threadId,
        ++turn,
        "user",
        userSource(manager, entry.parentId, message.content),
        "done",
        message.timestamp,
      );
      if (Array.isArray(message.content)) {
        const images = message.content.flatMap((block) => {
          if (block.type !== "image") return [];
          const parsed = chatImageSchema.safeParse(block);
          return parsed.success ? [parsed.data] : [];
        });
        if (images.length) user.images = images;
      }
      user.entryId = entry.id;
      messages.push(user);
    } else if (message.role === "assistant") {
      const status =
        message.stopReason === "aborted" ? "stopped" : message.stopReason === "error" ? "failed" : "done";
      const previous = messages.at(-1);
      let assistant = previous?.role === "assistant" ? previous : undefined;
      const finalResponseStart = assistant?.content.length ?? 0;
      const { content, reasoning, tools } = projectAssistantContent(
        assistant?.content ?? "",
        message,
        assistantOrder,
      );
      assistantOrder += message.content.length;
      if (assistant) {
        assistant.content = content;
        assistant.status = status;
      } else {
        assistant = turnMessage(threadId, turn, "assistant", content, status, message.timestamp);
        if (previous?.role === "extension" && messages.some(item => item.id === assistant?.id)) assistant.id += ":" + entry.id;
        messages.push(assistant);
      }
      assistant.lifecycle = {
        revision: 0,
        phase: "settled",
        step: (assistant.lifecycle?.step ?? 0) + 1,
        aborted: status === "stopped",
        model: {
          phase: status === "failed" || status === "stopped" ? "error" : "done",
          reason: message.stopReason === "pending" ? undefined : message.stopReason,
        },
      };
      assistant.finalResponseStart = finalResponseStart;
      assistant.finishedAt = entryTime(entry.timestamp, message.timestamp);
      assistant.entryId = entry.id;
      assistant.usage = addMessageUsage(assistant.usage, message.usage);
      if (reasoning.length) assistant.reasoning = [...(assistant.reasoning ?? []), ...reasoning];
      if (tools.length) {
        assistant.tools = [
          ...(assistant.tools ?? []),
          ...tools.map<ToolActivity>(({ call, offset, order }) => ({
            id: call.id,
            name: call.name,
            status: "interrupted",
            offset,
            order,
            ...toolFields(call.name, call.arguments, cwd),
          })),
        ];
      }
    } else if (message.role === "toolResult") {
      const previous = messages.at(-1);
      if (previous?.role !== "assistant") continue;
      previous.finishedAt = entryTime(entry.timestamp, message.timestamp);
      const tool = previous.tools?.find(({ id }) => id === message.toolCallId);
      if (tool) {
        previous.entryId = entry.id;
        tool.status = finishedToolStatus(message.toolName, message.isError, message.content);
        Object.assign(tool, toolFields(message.toolName, undefined, cwd, message));
        const calls = message.nestedCalls?.calls;
        if (calls?.length) {
          const ids = new Set(calls.map(({ id }) => id));
          for (const call of calls) {
            const parent = call.id.slice(0, call.id.lastIndexOf("/"));
            previous.tools?.push({
              id: call.id,
              name: call.name,
              parentToolCallId: ids.has(parent) ? parent : tool.id,
              status: call.status === "ok" ? "done" : call.status === "unfinished" ? "interrupted" : "failed",
              offset: tool.offset,
              order: tool.order,
              ...toolFields(call.name, call.arguments, cwd),
              output: call.error,
              durationMs: call.durationMs,
            });
          }
        }
      }
    }
  }

  return { messages, turn };
}

function entryTime(timestamp: string, fallback: number) {
  const time = Date.parse(timestamp);
  return Number.isFinite(time) ? time : fallback;
}
