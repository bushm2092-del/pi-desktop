import { AssistantMessageLayout } from "@pi-desktop/ui/components/assistant-message-layout";
import { Markdown } from "@pi-desktop/ui/components/markdown";
import { TurnNavigator } from "@pi-desktop/ui/components/turn-navigator";
import { UserMessageBubble } from "@pi-desktop/ui/components/user-message-bubble";
import { Example } from "@ui-docs/example";
import { useId, useRef, useState } from "react";

const turns = [
  { id: "scope", prompt: "这次更新主要改了什么？", response: "这次更新集中在会话阅读体验：左侧增加轮次导航，在长对话中可以直接回到之前的提问。" },
  {
    id: "preview",
    prompt: "不用先跳到正文，能不能在刻度旁预览完整的提问标题和回复，确认之后再跳过去？",
    response: "可以。把指针停在刻度上，会显示这一轮的提问和回复摘要。\n\n- 确认摘要对应你要找的内容。\n- 点击刻度回到消息正文。\n- 在正文里继续阅读完整回复。",
  },
  { id: "context", prompt: "往下滚动时，导航会跟着变化吗？", response: "会。随着消息区滚动，当前轮次的刻度会高亮，方便确认正在阅读哪一段。" },
  { id: "bookmark", prompt: "值得保留的内容怎么标记？", response: "在摘要右上角点击收藏按钮。收藏后，刻度旁会出现一个小圆点；再次点击可取消收藏。" },
  { id: "keyboard", prompt: "键盘怎么操作？", response: "用 Tab 进入导航，上下方向键浏览，Enter 跳转到消息。按右方向键可进入摘要中的收藏按钮。" },
];

export default function TurnNavigatorExample() {
  const prefix = useId();
  const viewport = useRef<HTMLDivElement>(null);
  const anchors = useRef(new Map<string, HTMLElement>());
  const [activeId, setActiveId] = useState(turns[0].id);
  const [bookmarks, setBookmarks] = useState(() => new Set(["bookmark"]));

  function jumpTo(id: string) {
    const container = viewport.current;
    const anchor = anchors.current.get(id);
    if (!container || !anchor) return;
    container.scrollTop += anchor.getBoundingClientRect().top - container.getBoundingClientRect().top;
  }

  function syncActive() {
    const container = viewport.current;
    if (!container) return;
    const edge = container.getBoundingClientRect().top + 1;
    setActiveId(turns.findLast(({ id }) => (anchors.current.get(id)?.getBoundingClientRect().top ?? Infinity) <= edge)?.id ?? turns[0].id);
  }

  function toggleBookmark(id: string) {
    setBookmarks((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return (
    <Example>
      <div className="relative h-80 w-full rounded-xl border border-default bg-surface">
        <div ref={viewport} onScroll={syncActive} className="h-full overflow-y-auto overscroll-contain pe-4 ps-14">
          {turns.map(({ id, prompt, response }) => (
            <article key={id} id={`${prefix}-${id}`} ref={(element) => {
              if (element) anchors.current.set(id, element);
              else anchors.current.delete(id);
            }} className="flex flex-col gap-4 border-b border-default py-4 last:min-h-full last:border-b-0">
              <UserMessageBubble>{prompt}</UserMessageBubble>
              <AssistantMessageLayout assistantLabel="助手">
                <Markdown>{response}</Markdown>
              </AssistantMessageLayout>
            </article>
          ))}
        </div>
        <TurnNavigator items={turns.map((turn) => ({ ...turn, targetId: `${prefix}-${turn.id}` }))}
          activeId={activeId} bookmarks={bookmarks} onToggleBookmark={toggleBookmark} onNavigate={jumpTo} />
      </div>
    </Example>
  );
}
