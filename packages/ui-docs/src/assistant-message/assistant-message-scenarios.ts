import type { Message, ToolActivity } from "@pi-desktop/protocol";
import type { AgentMessageBlock, AgentMessageProps } from "@pi-desktop/web/preview/agent-message";
import { splitBlocks } from "@pi-desktop/web/preview/message-blocks";
import { assistantCodeExamples } from "./assistant-message-code-example";

type MessageCaseProps = Pick<
  AgentMessageProps,
  "id" | "status" | "isLatest" | "blocks" | "defaultExpanded" | "error" | "commandsDisabled" | "commandError"
>;

interface AssistantMessageScenario extends MessageCaseProps {
  label: string;
  elapsedMs?: number;
  showFileChanges?: boolean;
  compaction?: Message["compaction"];
}

const report = `## 发布检查完成

**核心检查已通过。** 我修复了格式问题，并给输出较长的报告加上了滚动区域。入口和操作仍沿用原有实现。

| 检查项 | 结果 | 说明 |
| :--- | :---: | :--- |
| 类型检查 | 通过 | Web 工作区 |
| 格式检查 | 已修复 | 首轮失败，调整后通过 |
| 无障碍 | 通过 | 键盘展开和焦点归还 |

> 验收记录以 \`report.md\` 为准，构建产物可以继续交给发布流程。

\`\`\`ts
const report = { status: "ready", checks: ["types", "format", "keyboard"] };
export default report;
\`\`\`

1. 复核配置文件 diff。
   - 检查窄屏换行与深色主题。
2. 查看[发布报告预览](#assistant-message-preview)。
`;

const fileRead: ToolActivity = {
  id: "read-config",
  name: "read",
  path: "config/release.ts",
  status: "done",
};

const fileEdits: readonly ToolActivity[] = [
  {
    id: "edit-config",
    name: "edit",
    path: "config/release.ts",
    status: "done",
    diff: { added: 2, removed: 1 },
    patch: [
      ' 1 export const channel = "beta";',
      "-2 export const checks = ['types'];",
      "+2 export const checks = ['types', 'format'];",
      "+3 export const includeKeyboardCheck = true;",
      " ...",
      " 12 export const reportPath = 'report.md';",
    ].join("\n"),
  },
  {
    id: "write-report",
    name: "write",
    path: "docs/report.md",
    status: "done",
    diff: { added: 2, removed: 0 },
    patch: "+1 # 发布检查\n+2 类型、格式和键盘检查均已通过。",
  },
  {
    id: "write-plan",
    name: "write",
    path: "docs/keyboard-checklist.md",
    status: "done",
    diff: { added: 1, removed: 0 },
    patch: "+1 - 折叠后保留最终答复和操作栏。",
  },
  {
    id: "edit-tests",
    name: "edit",
    path: "tests/release/checks.test.ts",
    status: "done",
    diff: { added: 1, removed: 0 },
    patch: "+7 expect(report.status).toBe('ready');",
  },
];

const releaseChecks: readonly ToolActivity[] = [
  {
    id: "typecheck",
    name: "bash",
    command: "pnpm --filter @pi-desktop/web typecheck",
    output: "> @pi-desktop/web typecheck\n> tsc --noEmit",
    status: "done",
  },
  {
    id: "format-check",
    name: "bash",
    command: "pnpm exec prettier --check config/release.ts docs/report.md",
    output: "[warn] config/release.ts\n[warn] Code style issues found. Run Prettier with --write to fix.",
    status: "failed",
  },
  {
    id: "review-report",
    name: "mcp__qa__review_report",
    output: '{\n  "result": "passed",\n  "checks": ["keyboard", "links", "layout"]\n}',
    status: "done",
    truncated: true,
  },
];

export const assistantPreviewFiles = [fileRead, ...fileEdits];
export const assistantPreviewContent: Partial<Record<string, string>> = {
  "config/release.ts": [
    "```ts",
    'export const channel = "beta";',
    'export const checks = ["types"];',
    "```",
  ].join("\n"),
  "docs/report.md": "## 发布检查\n\n类型、格式和键盘检查均已通过。",
};

const inspection = {
  id: "inspect",
  type: "markdown",
  phase: "progress",
  markdown: "我会先读取发布配置和文件清单，再检查类型、格式以及按钮的键盘操作。",
} satisfies AgentMessageBlock;

const reasoning = {
  id: "reasoning",
  type: "reasoning",
  text: "**发布检查重点**\n\n按类型、格式和键盘操作核对配置，记录需要复测的步骤。",
} satisfies AgentMessageBlock;

const completeBlocks: readonly AgentMessageBlock[] = [
  reasoning,
  inspection,
  {
    id: "find-files",
    type: "tools",
    tools: [
      fileRead,
      { id: "grep", name: "grep", path: "config/", status: "done" },
      { id: "find", name: "find", path: "docs/", status: "done" },
      { id: "list", name: "ls", path: "tests/release/", status: "done" },
    ],
  },
  {
    id: "validate",
    type: "markdown",
    phase: "progress",
    markdown: "类型检查通过了。格式检查找到了一个问题，下面保留首轮错误输出和审核工具的返回结果。",
  },
  {
    id: "check-results",
    type: "tools",
    tools: releaseChecks,
  },
  {
    id: "changes",
    type: "tools",
    tools: fileEdits,
  },
  {
    id: "recheck",
    type: "markdown",
    phase: "progress",
    markdown: "已调整配置。最后一次补丁检查没有输出。",
  },
  {
    id: "check-diff",
    type: "tools",
    tools: [{ id: "diff-check", name: "bash", command: "git diff --check", status: "done" }],
  },
  { id: "report", type: "markdown", phase: "answer", markdown: report },
];

const finalSummary = {
  id: "final",
  type: "markdown",
  phase: "answer",
  markdown: "检查已完成。回归结果记录在 `report.md`，可以开始下一步验收。",
} satisfies AgentMessageBlock;

const beforeFinalParagraph = `${inspection.markdown}\n\n检查已完成。`;
const toolAssistedReply = splitBlocks({
  content: `${beforeFinalParagraph}\n\n回归结果记录在 \`report.md\`，可以开始下一步验收。`,
  finalResponseStart: inspection.markdown.length,
  tools: releaseChecks.map((tool, index) => ({
    ...tool,
    offset: inspection.markdown.length,
    order: index + 1,
  })),
  reasoning: [
    { offset: inspection.markdown.length, order: 0, text: reasoning.text, running: false },
    {
      offset: beforeFinalParagraph.length,
      order: releaseChecks.length + 2,
      text: "核对发布报告的路径。",
      running: false,
    },
  ],
});

export const assistantMessageScenarios: readonly AssistantMessageScenario[] = [
  ...assistantCodeExamples.map(
    ({ id, label, markdown }): AssistantMessageScenario => ({
      id,
      label,
      status: "done",
      blocks: [{ id: "answer", type: "markdown", phase: "answer", markdown }],
    }),
  ),
  {
    id: "gallery-assistant-message",
    label: "完整回复 · 已展开",
    status: "done",
    elapsedMs: 368_000,
    defaultExpanded: true,
    compaction: "done",
    showFileChanges: true,
    blocks: completeBlocks,
  },
  {
    id: "assistant-message-collapsed",
    label: "思考和工具 · 默认收起",
    status: "done",
    elapsedMs: 82_000,
    blocks: toolAssistedReply,
  },
  {
    id: "assistant-message-reasoning-only",
    label: "仅思考 · 默认收起",
    status: "done",
    elapsedMs: 615,
    blocks: [reasoning, finalSummary],
  },
  {
    id: "assistant-message-tools-only",
    label: "仅工具 · 无输出",
    status: "done",
    elapsedMs: 2_000,
    blocks: [
      {
        id: "checks",
        type: "tools",
        tools: [
          { id: "empty-output", name: "bash", command: "git diff --check", status: "done" },
          { id: "missing-command", name: "bash", status: "done" },
        ],
      },
    ],
  },
  {
    id: "assistant-message-thinking",
    label: "等待首段输出",
    status: "streaming",
    blocks: [],
  },
  {
    id: "assistant-message-reasoning",
    label: "生成中 · 正在思考",
    status: "streaming",
    blocks: [{ ...reasoning, running: true }],
  },
  {
    id: "assistant-message-streaming",
    label: "生成中 · 思考结束，正文开始",
    status: "streaming",
    blocks: [
      reasoning,
      {
        id: "partial",
        type: "markdown",
        phase: "progress",
        markdown: "我正在汇总检查结果，已确认以下两项：\n\n- 配置文件已读取。\n- 类型检查正在准备。",
      },
    ],
  },
  {
    id: "assistant-message-running",
    label: "生成中 · 工具活动",
    status: "streaming",
    showFileChanges: true,
    blocks: [
      {
        id: "progress",
        type: "markdown",
        phase: "progress",
        markdown: "正在运行 Web 类型检查，命令已经开始输出。",
      },
      {
        id: "running-tools",
        type: "tools",
        tools: [
          { id: "running-read", name: "read", path: "config/release.ts", status: "running" },
          {
            id: "running-shell",
            name: "bash",
            command: "pnpm --filter @pi-desktop/web typecheck",
            output: "> tsc --noEmit",
            status: "running",
          },
          { id: "finished-read", name: "read", path: "package.json", status: "done" },
        ],
      },
    ],
  },
  {
    id: "assistant-message-stopped",
    label: "手动停止 · 命令与压缩中断",
    status: "stopped",
    elapsedMs: 12_000,
    compaction: "interrupted",
    commandsDisabled: true,
    blocks: [
      { id: "progress", type: "markdown", phase: "progress", markdown: "已收集配置，正在运行最后一项检查。" },
      {
        id: "stopped-tools",
        type: "tools",
        tools: [
          {
            id: "stopped-shell",
            name: "bash",
            command: "pnpm build",
            output: "Building web assets…",
            status: "interrupted",
          },
        ],
      },
    ],
  },
  {
    id: "assistant-message-failed",
    label: "生成失败 · 操作错误",
    status: "failed",
    error: "生成时连接中断。已保留收到的内容。",
    commandError: "未能创建会话分支，请稍后重试。",
    blocks: [
      {
        id: "partial",
        type: "markdown",
        phase: "progress",
        markdown: "我已整理出第一条建议：先核对发布配置。",
      },
    ],
  },
  {
    id: "assistant-message-fallback-error",
    label: "生成失败 · 默认提示",
    status: "failed",
    blocks: [],
  },
  {
    id: "assistant-message-text",
    label: "纯文本完成 · 最新回复",
    status: "done",
    isLatest: true,
    elapsedMs: 8_000,
    blocks: [finalSummary],
  },
];
