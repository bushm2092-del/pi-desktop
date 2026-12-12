import { t } from "@lingui/core/macro";
import type { Message, WorkspacePreferences } from "@pi-desktop/protocol";
import { useWorkspaceStore } from "../workspace/store";

const localRuns = new Map<string, string>();

export function trackLocalRun(threadId: string, messageId: string) {
  localRuns.set(threadId, messageId);
}

export function advanceLocalRun(threadId: string, messageId: string) {
  if (localRuns.has(threadId)) trackLocalRun(threadId, messageId);
}

export function clearLocalRun(threadId: string, messageId: string) {
  if (localRuns.get(threadId) === messageId) localRuns.delete(threadId);
}

export function notifyLocalRunFinished(
  threadId: string,
  message: Message,
  preferences: WorkspacePreferences | undefined,
  canOpen: () => boolean,
) {
  if (localRuns.get(threadId) !== message.id) return;
  localRuns.delete(threadId);
  if (
    !preferences?.notifications ||
    !document.hidden ||
    (message.status !== "done" && message.status !== "failed") ||
    (preferences.notificationEvents !== "all" &&
      (message.status === "done" ? preferences.notificationEvents !== "complete" : preferences.notificationEvents !== "failed")) ||
    typeof Notification === "undefined" ||
    Notification.permission !== "granted"
  )
    return;

  try {
    const notice = new Notification("Pi Desktop", { body: message.status === "done" ? t`Reply complete` : t`Generation failed`, tag: message.id });
    notice.onclick = () => {
      window.focus();
      if (canOpen()) useWorkspaceStore.getState().openThread(threadId);
      notice.close();
    };
  } catch {
    // Some platforms expose notification permissions but do not support page notifications.
  }
}
