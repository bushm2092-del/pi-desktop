import { splitConversationQuotes, type MethodResult } from "@pi-desktop/protocol";
import { CoreError } from "../errors.js";
import type { SessionRecord } from "../repository.js";
import { messageText } from "./history.js";
import { readSession } from "./pi-sessions.js";
import { PROMPT_SOURCE_ENTRY, readPromptSource } from "./prompt-source.js";

function branchPrompt(manager: NonNullable<ReturnType<typeof readSession>>, text: string, parentId: string | null) {
  const parent = parentId ? manager.getEntry(parentId) : undefined;
  return parent?.type === "custom" && parent.customType === PROMPT_SOURCE_ENTRY
    ? readPromptSource(parent.data, text)
    : text;
}

export function sessionTree(record: SessionRecord): MethodResult<"threads.tree"> {
  const manager = readSession(record);
  if (!manager) return [];
  const active = new Set(manager.getBranch().map(({ id }) => id));
  const visibleParents = new Map<string, string | null>();
  const rows: MethodResult<"threads.tree"> = [];
  for (const entry of manager.getEntries()) {
    const parentId = entry.parentId ? (visibleParents.get(entry.parentId) ?? null) : null;
    if (entry.type !== "message" || (entry.message.role !== "user" && entry.message.role !== "assistant")) {
      visibleParents.set(entry.id, parentId);
      continue;
    }
    const { role, content } = entry.message;
    const persisted = messageText(content);
    const text = (role === "user" ? splitConversationQuotes(branchPrompt(manager, persisted, entry.parentId)).text : persisted).trim();
    if (!text && role === "assistant") {
      visibleParents.set(entry.id, parentId);
      continue;
    }
    visibleParents.set(entry.id, entry.id);
    rows.push({ entryId: entry.id, parentId, role, text: text.slice(0, 300), active: active.has(entry.id) });
  }
  return rows;
}

export function switchSessionBranch(record: SessionRecord, entryId: string) {
  const manager = readSession(record);
  const entry = manager?.getEntry(entryId);
  if (
    !manager ||
    entry?.type !== "message" ||
    (entry.message.role !== "user" && entry.message.role !== "assistant")
  ) {
    throw new CoreError("NotFound", "消息已不存在", "messageNotFound");
  }
  if (entry.message.role === "assistant" && manager.getLeafId() === entryId) return {};
  const draft = entry.message.role === "user"
    ? branchPrompt(manager, messageText(entry.message.content), entry.parentId)
    : undefined;
  const leaf = entry.message.role === "user" ? entry.parentId : entryId;
  if (leaf) manager.branch(leaf);
  else manager.resetLeaf();
  // Pi reloads the last appended entry as its leaf. This marker persists the selection without entering model context.
  manager.appendCustomEntry("pi-desktop:tree-position");
  return { draft };
}
