import { useRef } from "react";
import type { ReviewConfig, BoardColumn, ChatImage, ComposerModelChoice } from "@pi-desktop/protocol";
import { useSendMessage } from "../conversation/messages";
import { useRemoteHosts } from "../remote/remote-hosts";
import { useCreateThread } from "../threads/queries";
import { useWorkspaceStore } from "../workspace/store";
export function useNewThread(
  projectId: string | null,
  afterSend: (id: string) => void,
  column?: BoardColumn,
  review?: ReviewConfig,
) {
  const createThread = useCreateThread(column, review);
  const send = useSendMessage();
  const draftThread = useRef<{ projectId: string | null; id: string } | undefined>(undefined);

  async function submit(
    text: string,
    images: ChatImage[] | undefined,
    { model, effort }: ComposerModelChoice,
    options: { references?: string[] },
  ) {
    const revision = useRemoteHosts.getState().revision;
    if (!draftThread.current || draftThread.current.projectId !== projectId) {
      const thread = await createThread.mutateAsync(projectId);
      draftThread.current = { projectId, id: thread.id };
    }
    if (useRemoteHosts.getState().revision !== revision) return false;
    const threadId = draftThread.current.id;
    await send.mutateAsync({
      threadId,
      text,
      images,
      model: model ?? undefined,
      thinkingLevel: effort ?? undefined,
      ...options,
    });
    if (useRemoteHosts.getState().revision !== revision) return;
    useWorkspaceStore.getState().setModelChoice(threadId, { model, effort });
    draftThread.current = undefined;
    afterSend(threadId);
  }
  return { submit, pending: createThread.isPending || send.isPending };
}
