import { MarqueeText } from "@pi-desktop/ui/components/marquee-text";
import { Example } from "@ui-docs/example";

export default function MarqueeTextExample() {
  return (
    <Example>
      <div className="group flex w-44 items-center rounded-lg bg-(--color-background-secondary-ghost-hover) px-3 py-2">
        <MarqueeText>这是一段宽度不足时会在悬停后滚动的项目名称</MarqueeText>
      </div>
      <div className="group flex w-64 items-center rounded-lg bg-(--color-background-secondary-ghost-hover) px-3 py-2">
        <MarqueeText>短文本不会滚动</MarqueeText>
      </div>
    </Example>
  );
}
