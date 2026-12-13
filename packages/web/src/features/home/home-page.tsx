import { useNewThread } from "./use-new-thread";
import { Composer } from "../composer/composer";
import { ComposerUtilityRail } from "../composer/composer-utility-rail";
import { MainSurface } from "../shell/main-surface";
import { HOME_DRAFT_KEY, useWorkspaceStore } from "../workspace/store";
import { HomeHero } from "./home-hero";

/** 首页：选好项目后发送第一条消息，会创建会话并跳转到会话页。 */
export function HomePage() {
  const projectId = useWorkspaceStore((state) => state.draftProjectId);
  const openThread = useWorkspaceStore((state) => state.openThread);
  const navigation = useWorkspaceStore.getState();
  const { submit } = useNewThread(projectId, (threadId) => {
    const current = useWorkspaceStore.getState();
    if (
      !current.boardOpen &&
      current.activeThreadId === null &&
      current.draftProjectId === projectId &&
      current.backHistory === navigation.backHistory &&
      current.forwardHistory === navigation.forwardHistory
    ) {
      openThread(threadId);
    }
  });

  return (
    <MainSurface
      body={<HomeHero />}
      rail={<ComposerUtilityRail />}
      composer={<Composer draftKey={HOME_DRAFT_KEY} projectId={projectId} onSubmit={submit} />}
    />
  );
}
