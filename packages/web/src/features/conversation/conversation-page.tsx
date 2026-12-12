import { MainSurface } from "../shell/main-surface";
import { useConversationContent } from "./use-conversation-content";

export function ConversationPage({ threadId }: { threadId: string }) {
  const { body, composer } = useConversationContent({ threadId });
  return <MainSurface fixedBody body={body} composer={composer} />;
}
