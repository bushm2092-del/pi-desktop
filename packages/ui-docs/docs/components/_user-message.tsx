import { formatPromptFileReferences } from "@pi-desktop/protocol";
import { IconButton } from "@pi-desktop/ui/components/icon-button";
import { CopiedIcon, CopyIcon } from "@pi-desktop/ui/components/icons";
import { UserMessageBubble } from "@pi-desktop/ui/components/user-message-bubble";
import { useCopyToClipboard } from "@pi-desktop/ui/lib/use-copy-to-clipboard";
import { PromptReferenceContent } from "@/components/prompt-reference-content";

const examples = [
  {
    label: "纯文本",
    content: "请用一段话总结这次讨论，再列出三条需要确认的事项。",
    time: "21:52",
  },
  {
    label: "文件与图片引用",
    content:
      "请对照主题变量和截图，找出用户消息背景与留白的差异。" +
      formatPromptFileReferences([
        "packages/ui/src/theme/desktop-window.css",
        "docs/design/Conversation Review.md",
        "docs/design/user-message-light.png",
      ]),
    time: "21:53",
  },
  {
    label: "Skills 命令",
    content: "/skill:ui-review 请先检查键盘操作，再按影响程度列出发现。",
    time: "21:54",
  },
  {
    label: "混合消息：历史 Skills、图片附件、多段文字与多个文件",
    content:
      [
        '<skill name="ui-review" location="/workspace/.pi/skills/ui-review/SKILL.md">',
        "References are relative to /workspace/.pi/skills/ui-review.",
        "Review UI consistency and accessibility.",
        "</skill>",
        "",
        "请检查本次对话界面改动，结合附件和下面的文件给出结论。",
        "",
        "1. 对照图标与视觉规范，检查浅色和深色主题。",
        "2. 在窄窗口下检查多行文字、文件引用和图片附件是否会溢出。",
        "3. 按优先级列出问题；每条标注对应文件，先不修改代码。",
      ].join("\n") +
      formatPromptFileReferences([
        "packages/ui/src/components/user-message-bubble.tsx",
        "packages/web/src/components/prompt-reference-content.tsx",
        "docs/design/conversation-user-message-narrow-viewport-accessibility-review.md",
        "docs/design/user-message-dark.png",
      ]),
    images: <img src="/pi-badge.svg" alt="待核对的 Pi Desktop 品牌标志" width={112} height={112} />,
    time: "21:55",
  },
];

function UserMessageExampleActions({ text }: { text: string }) {
  const { copied, copy } = useCopyToClipboard();
  return (
    <IconButton
      variant="transparent"
      size="xs"
      radius="full"
      aria-label={copied ? "已复制" : "复制"}
      onClick={() => copy(text)}
    >
      {copied ? <CopiedIcon /> : <CopyIcon />}
    </IconButton>
  );
}

export default function UserMessageExample() {
  return (
    <div className="grid w-full gap-5">
      {examples.map(({ label, content, images, time }) => (
        <section key={label} aria-label={label} className="grid gap-2">
          <span className="text-xs text-tertiary">{label}</span>
          <UserMessageBubble images={images} actions={<UserMessageExampleActions text={content} />} time={time}>
            <PromptReferenceContent text={content} />
          </UserMessageBubble>
        </section>
      ))}
    </div>
  );
}
