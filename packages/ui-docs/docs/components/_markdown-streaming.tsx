import { useEffect, useState } from "react";
import { Button } from "@pi-desktop/ui/components/button";
import { Markdown } from "@pi-desktop/ui/components/markdown";
import { Example } from "@ui-docs/example";

const story =
  "雨停的时候，旧书店门口还摆着一把滴水的伞。我推门进去，老板正用一张褪色的车票给书做记号。票面上的日期是五月十七日，终点站那一栏磨白了，只剩下一个三点水。" +
  "我问他还记不记得要去哪儿，他把书翻过来，指给我看扉页上用铅笔画的一座桥。桥下有三只很小的鸭子，其中一只被橡皮擦过，只留下浅浅的印子。" +
  "那天他带女儿坐慢车去河边写生，孩子嫌鸭子一直游，怎么也数不清，最后干脆合上本子，蹲在桥头看了半个下午。" +
  "说话间，门口的伞被人收了起来。一个穿蓝外套的小姑娘从书架后探出头，晃了晃手里的画夹，催外公快一点，再晚就赶不上车了。" +
  "老板把旧票夹回书里，从抽屉里拿出两张新票。我侧身给他们让路，这一次看清了终点站的名字。";

const characters = Array.from(story);
const batchSize = 14;

export default function MarkdownStreamingExample() {
  const [end, setEnd] = useState(0);
  const running = end > 0 && end < characters.length;

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      setEnd(Math.min(end + batchSize, characters.length));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [end, running]);

  return (
    <Example>
      <div className="flex w-full min-w-0 flex-col items-start gap-3">
        <Button size="sm" variant="outline" disabled={running} onClick={() => setEnd(batchSize)}>
          {running ? "正在输出…" : end ? "重新播放" : "播放流式示例"}
        </Button>
        {end > 0 && (
          <Markdown streaming={running} fadeInDurationMs={500}>{characters.slice(0, end).join("")}</Markdown>
        )}
      </div>
    </Example>
  );
}
