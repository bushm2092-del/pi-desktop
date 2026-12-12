import { useRef } from "react";
import type { ChatImage, ComposerModelChoice } from "@pi-desktop/protocol";
import { Composer } from "../composer/composer";
import { ComposerUtilityRail } from "../composer/composer-utility-rail";
import { useSendMessage } from "../conversation/messages";
import { useRemoteHosts } from "../remote/remote-hosts";
import { MainSurface } from "../shell/main-surface";
import { useCreateThread } from "../threads/queries";
import { HOME_DRAFT_KEY, useWorkspaceStore } from "../workspace/store";
import { HomeHero } from "./home-hero";

/** 首页：选好项目后发送第一条消息，会创建会话并跳转到会话页。 */
export function HomePage() {
  const projectId = useWorkspaceStore((state) => state.draftProjectId);
  const openThread = useWorkspaceStore((state) => state.openThread);
  const createThread = useCreateThread();
  const send = useSendMessage();
  const draftThread = useRef<{ projectId: string | null; id: string } | undefined>(undefined);

  async function submit(
    text: string,
    images: ChatImage[] | undefined,
    { model, effort }: ComposerModelChoice,
    options: { references?: string[] },
  ) {
    const navigation = useWorkspaceStore.getState();
    const revision = useRemoteHosts.getState().revision;
    if (!draftThread.current || draftThread.current.projectId !== projectId) {
      const thread = await createThread.mutateAsync(projectId);
      draftThread.current = { projectId, id: thread.id };
    }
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
    const current = useWorkspaceStore.getState();
    if (
      current.activeThreadId === null &&
      current.draftProjectId === projectId &&
      current.backHistory === navigation.backHistory &&
      current.forwardHistory === navigation.forwardHistory
    ) {
      openThread(threadId);
    }
  }

  return (
    <MainSurface
      body={<HomeHero />}
      rail={<ComposerUtilityRail />}
      composer={<Composer draftKey={HOME_DRAFT_KEY} projectId={projectId} onSubmit={submit} />}
    />
  );
}
