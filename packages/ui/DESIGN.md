---
version: alpha
name: Pi Desktop
description: >
  Pi Desktop 的界面设计系统。安静、紧凑、以对话内容为中心的桌面工具风格，
  浅色和深色主题通过 CSS 变量切换。所有页面和组件必须通过 `packages/ui` 实现，
  不允许在业务代码里重新定义颜色、尺寸和圆角。
colors:
  text: "#1a1c1f"
  text-secondary: "#1a1c1fb2"
  text-tertiary: "#1a1c1f7e"
  background: "#ffffff"
  surface-under: "#f6f6f6"
  border: "#1a1c1f14"
  accent: "#0169cc"
  accent-composer: "#2c67c5"
  user-message: "#e8f3fe"
  success: "#00692a"
  warning: "#923b0f"
  danger: "#911e1b"
  info: "#004f99"
typography:
  body:
    fontFamily: system-ui
    fontSize: 14px
    fontWeight: 430
    lineHeight: 1.5
  body-sm:
    fontFamily: system-ui
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.4
  caption:
    fontFamily: system-ui
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.33
  title:
    fontFamily: system-ui
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.3
  heading:
    fontFamily: system-ui
    fontSize: 28px
    fontWeight: 500
    lineHeight: 1.2
  code:
    fontFamily: ui-monospace
    fontSize: 12px
    lineHeight: 1.5
rounded:
  xs: 4px
  sm: 6px
  md: 8px
  lg: 10px
  xl: 12px
  2xl: 16px
  3xl: 20px
  4xl: 24px
  full: 9999px
spacing:
  unit: 4px
  row-x: 8px
  toolbar-height: 46px
components:
  control-height:
    2xs: 20px
    xs: 24px
    sm: 28px
    md: 32px
    lg: 36px
    xl: 44px
  button:
    rounded: "{rounded.lg}"
    height: "{components.control-height.md}"
  input:
    rounded: "{rounded.lg}"
    height: "{components.control-height.md}"
  menu:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.2xl}"
    padding: 4px
  dialog:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.3xl}"
  alert:
    rounded: "{rounded.xl}"
  toast:
    rounded: "{rounded.2xl}"
    width: 320px
---

# Pi Desktop 设计系统

本文件是 AI 和开发者编写界面代码的唯一规范。动手写界面之前先读完；与本文冲突的实现按本文修正。
令牌的真实来源是 `packages/ui/src/theme/*.css`，上面的 YAML 是它的摘要。数值冲突时以 CSS 为准，并同步更新本文件。
组件的用法示例见 `packages/ui-docs`。

## Overview

- 气质：安静、克制、信息密度适中。界面是对话内容的容器，自己不抢视觉重点。
- 层次靠“表面色 + 0.5px 细边框 + 轻阴影”表达，不用大面积彩色。强调色只用于主操作、选中和链接。
- 圆角偏大（控件 10px，菜单 16px，弹窗 20px），整体柔和；图标线性、1.5px 描边，风格统一。
- 桌面优先：鼠标 hover 反馈、键盘焦点环、可拖拽区域（`no-drag`）都要考虑。
- 优先复用[共享图标组件](src/components/icons/)。新增图标时参考[图标设计稿](../../docs/ui-reference/icons/) 中的 SVG 和预览图，组件放在 `src/components/icons/`。

## Colors

颜色全部通过语义变量使用，禁止写十六进制、`rgb()` 和 Tailwind 调色板色（如 `bg-gray-100`、`text-red-500`）。
浅色和深色由 `light-dark()` 在变量里完成，组件不写 `dark:`。

| 语义 | 变量 / 类名 | 用途 |
| --- | --- | --- |
| 正文 | `text-default` / `--color-text` | 主要文字 |
| 强调文字 | `text-emphasis` | 标题、选中项 |
| 次要 / 辅助 | `text-secondary` / `text-tertiary` | 说明、占位、图标默认色 |
| 页面背景 | `bg-background`、`bg-surface` | 内容底色 |
| 次级表面 | `bg-surface-secondary`、`bg-surface-under` | 分组底、嵌套面板 |
| 浮层表面 | `bg-(--color-surface-elevated-secondary)` | 菜单、弹窗、Toast，必须不透明 |
| 边框 | `border-default`、`border-subtle` | 卡片、输入框、分割线 |
| 悬停 / 按下 | `bg-secondary-ghost-hover`、`--color-background-secondary-ghost-active` | 所有可点击项 |
| 焦点环 | `ring-ring`（`--color-ring`） | 键盘焦点 |
| 状态 | `--color-text-{success,warning,danger,info}`、`--color-background-*-soft-alpha` | Alert、StatusIcon、危险操作 |

规则：

- 状态色成对使用：文字用 `--color-text-*`，底色用 `--color-background-*-soft-alpha`，不要自己调透明度。
- 需要新语义时，在 `theme/variables.css` 里同时给浅色和深色值，再使用。
- 悬浮在其他内容上的表面（菜单、补全列表、Toast、弹窗）一律不透明，不用 `backdrop-blur`，否则下层文字会透出来。

## Typography

- 字体：UI 用系统字体（`--font-sans`），代码用等宽（`--font-mono`）。不引入新字体。
- 字号只用这几级：`text-xs` 12、`text-sm` 13、`text-base` 14（正文）、`text-lg` 16（小标题）、`text-xl` 28（页面大标题）。不写 `text-[15px]` 之类任意值。
- 字重只用 400 / 500 / 600；标题用 `font-semibold`，正文不加粗。
- 弱化信息用 `text-secondary` 或 `text-tertiary`，不要用更小的字号来表达层级。
- 会话容器使用 `text-size-chat`。消息正文和代码字号分别由 `--message-font-size` 和 `--message-code-font-size` 控制。
- 长文本默认 `truncate` 并带 `title`；需要换行时用 `wrap-break-word`。

## Layout

- 间距基于 4px：`gap-1`=4、`gap-2`=8、`gap-3`=12。常用组合：行内容间距 `gap-2`，分组间距 `gap-4`，面板内边距 `p-3`/`p-4`。
- 控件高度必须走统一刻度，禁止写 `h-7`、`h-[30px]`：

| size | 高度 | 典型场景 |
| --- | --- | --- |
| `2xs` | 20 | 极紧凑的行内标签 |
| `xs` | 24 | 行内小操作，尽量少用 |
| `sm` | 28 | 设置页行内按钮、筛选下拉 |
| `md` | 32 | 默认 |
| `lg` | 36 | 表单主操作 |
| `xl` | 44 | 对话框里的大输入框、独立操作 |

- 同一行或同一工具栏里的控件必须使用同一个 size。
- 弹窗宽度用 `min(520px, 100vw - 2rem)` 一类写法，内容用 `DialogHeader / DialogBody / DialogFooter` 分区，不手写间距。
- 可滚动列表必须限制最大高度（如 `max-h-96`）并加 `overflow-y-auto overscroll-contain`。
- 顶部栏高度 46px，窗口拖拽区域上的可点击元素加 `no-drag`。

## Elevation & Depth

- 默认状态：无阴影，靠 `border-default` 区分。
- 悬浮层（Menu、Select 下拉面板、补全列表）：`--shadow-dropdown-overlay` + 细描边，背景不透明。Menu 和 Select 共用 `dropdownElevation`，不再叠加实线边框。
- 弹窗、Toast：`shadow-xl`，背景不透明；弹窗外层有半透明遮罩。
- 滚动边缘用遮罩渐变 `vertical-scroll-fade-mask`（上下各 16px 渐隐），不要叠白色渐变层。
- 不使用毛玻璃（`backdrop-blur`）、彩色阴影和大面积渐变。

## Shapes

- 圆角通过变量使用：控件用 `radius` 属性（`sm | md | lg | xl | full`），默认 `lg`(10px)；不写 `rounded-[10px]`。
- 嵌套时内层圆角小于外层：菜单 16px，里面的选项 12px；卡片 12px，里面的面板 8px。
- 胶囊形（`full`）只用于输入框搜索框、标签、Composer 工具按钮。
- 图标：线性、1.5px 描边、默认 16px，颜色继承文字色。状态图标用 `StatusIcon`，文件夹、箭头等通用图标统一来自 `ui/components/icons`，同一概念只用同一个图标（例如文件夹永远是 `FolderIcon`）。
- 斜杠命令菜单中，`/tree` 使用圆角层级图 `SessionHierarchyIcon`，`/fork` 使用弧形分流箭头 `SessionForkIcon`。
- 输入框和已发送消息的行内会话引用统一使用 16px 的 `ConversationQuoteIcon`，圆角框内两行文字表示原文片段，描边继承引用文字颜色。
- 会话导出和演示文稿分享使用同一枚 16px 的 `ShareIcon`，与标题栏面板图标保持相同的圆角和线宽。
- 文件类型图标统一由应用的 `FileTypeIcon` 提供。React 文件（`.jsx` / `.tsx`）与 TypeScript、CSS 使用相同的圆角底板尺寸；原子图案用 CSS 图标的蓝色，底板用 16% 不透明度的 TypeScript 蓝色。侧栏、标签页、文件选择和行内引用共用同一图案。

## Components

写界面时先在 `packages/ui/src/components` 找现成组件，找不到再用 shadcn CLI 添加，最后才新建。禁止在业务代码里重写下面这些东西：

| 需求 | 使用 |
| --- | --- |
| 按钮 | `Button`（`variant: ghost | transparent | outline | solid | soft`，`color: secondary | primary | danger | …`，`size`）；仅图标用 `IconButton`（必须带 `aria-label`） |
| Composer 工具栏按钮 | `ComposerButton` |
| 输入框 | `Input`（带图标用 `startSlot / endSlot`）、`SearchInput` |
| 下拉选择 | `Select`（带图标用 `icon`），选项与触发器等高，对号及其占位为行高的一半，不要用 Popover 自己拼 |
| 分段选择 | `Segmented`，页签用 `Tabs` |
| 弹窗 | `Dialog` + `DialogHeader / DialogBody / DialogFooter` |
| 下拉菜单 / 右键菜单 | 下拉用 `Menu`；右键用 `ContextMenu`，复用同一套菜单面板、行样式和令牌；输入建议用 `MenuList` / `MenuOption` |
| 流式 Markdown | 共享组件使用 Streamdown。正在追加的正文传入 `streaming`，新增字符默认淡入 300ms，可通过 `fadeInDurationMs` 调整，设为 0 可关闭。未闭合的行内语法临时补全。Mermaid 围栏闭合后显示图表；静态内容和紧凑预览直接展示。 |
| Markdown 文件链接 | `Markdown` 用现有行内链接样式展示文件图标、标签和可选行号。应用复用文件侧栏的 `FileEntryIcon`、类型色和 `--control-icon-size-sm`（16px）尺寸；文件和网站图标共用行内容器和间距，图标中心对齐文字大写字高的中心。代码格式的文件名有单独的底色内边距，行号不在括号内断行。点击打开文件，右键显示可用操作，普通网址仍按网页链接显示。 |
| 页面或弹窗内的提示条 | `Alert`（`default | info | success | warning | danger`，可带 `title`、`action`、`onDismiss`） |
| 瞬时反馈 | `toast` + 全局 `Toaster` |
| 对话中的网页入口 | `WebsitePreviewCard` 展示网站标题和副标题，卡片占满容器宽度，悬停时整卡使用淡底色并保留副标题，主体和「打开」执行默认操作，可通过菜单选择打开位置 |
| 应用启动 | 使用 `@pi-desktop/platform/loading` 的落块动画。每轮从空白开始，按 Pi 原色落块并满行消除，最后合拢成 Pi。启用减少动态效果时显示静态 Pi。 |
| 运行中的环形指示器 | `Spinner` 默认 16px，紧凑列表用 `size="sm"`（12px）。启用减少动态效果时显示静态圆环。 |
| 对话流里的一行状态 | `InlineNotice` |
| 用户消息气泡 | `UserMessageBubble` 在悬停、操作栏内聚焦或操作菜单打开时显示操作栏。分支和会话树入口与 `/fork`、`/tree` 共用 `SessionForkIcon` 和 `SessionHierarchyIcon`。 |
| 会话轮次导航 | `TurnNavigator` 的刻度独立悬浮在会话面板左边缘，不改变正文或输入框布局。轨道首次出现和新增轮次时在 240 毫秒内平滑增高，达到高度上限后以新刻度的入场动画提示新增轮次。启用减少动态效果时立即更新；线条固定 2px、间距 10px，当前轮加深，悬停时当前及相邻刻度的长度、颜色和透明度平滑过渡。已收藏轮次的刻度和圆点与摘要里的实心书签共用同一主题黄色。共享 `Popover` 的 `bare` 浮层承载 320px 摘要卡；提问一行、回复三行，溢出显示省略号；回复用 `Markdown variant="preview"`，不加载媒体。窄会话面板隐藏刻度栏。 |
| PowerPoint 幻灯片 | `PowerPointPreview`：路径和胶囊工具栏固定于顶部；窄面板优先显示文件名，路径保留在悬停提示中。缩放、演示、下载使用共享菜单，工具栏和缩略图栏复用共享演示文稿图标；页刻度悬停展开缩略图浮层，宽面板固定后独立占一列。标注模式保留缩略图栏，悬停预选幻灯片对象，点击标注整个对象或拖框标注任意区域。批注以页内相对坐标覆盖在幻灯片上，不修改原文件。 |
| 设置面板页头 | `SettingsPaneHeader` 使用单行次要文字显示页面名称，右侧操作通过 `actions` 传入 |
| 列表式表单行 | `ListField`、`ListFieldAction` |
| 可折叠分组 | `CollapsibleRow` |
| 浮层提示 | `Tooltip`、`Popover`；受控浮层可用 `PopoverAnchor` 独立定位 |

约定：

- 错误展示：表单、弹窗、设置页的错误一律 `Alert variant="danger"`，不手写 `<p role="alert">`。连接状态用 `ConnectionNotice`，重试等操作放进 `action`。
- 需要用户确认的危险操作用 `Button color="danger"`，并在弹窗里说明后果。
- 交互状态必须齐全：hover、`focus-visible`、disabled、选中（`selected`）、加载中。
- 拖拽排序：列表项统一用 `useDragReorder`（`ui/lib/use-drag-reorder`）和 `reorderIds`，拖动项变淡、目标位置出现 2px 指示线，样式来自 `.drag-reorder`，不要各自手写 `onDragStart` / `onDrop`。纵向列表默认 `axis="y"`，标签栏用 `axis="x"`。
- 展开 / 收起：整行都是点击区域，带旋转的 `ChevronRightIcon`；展开状态不再保留 hover 底色，避免与内容面板色块叠加。
- 对话工具组和每次调用的明细默认收起。工具组标题显示最新调用，接到后续正文或其他非工具组消息时显示该组统计。
- 新组件的文件放在 `components/<name>/<name>.tsx`，样式用 Tailwind 加共享变量；复杂状态样式才放同目录的 `*.module.css`；组件级令牌放同目录 `*-tokens.css`。同时补 `ui-docs/docs/components/<name>.mdx` 和示例。
- 组件 API：用 `size` / `radius` / `variant` / `color` 这些统一属性名，类型来自 `lib/control.ts`；不要为单个页面加 `className` 补丁来改高度、圆角、颜色。

## Do's and Don'ts

Do：

- 先复用，再组合，最后才新建；业务代码里只组合 `ui` 组件。
- 颜色、圆角、尺寸、阴影都走变量或刻度。
- 同一类元素在全应用保持同一外观：同一类错误用同一个 `Alert`，同一概念用同一个图标。
- 图标按钮写 `aria-label`；表单控件写 `aria-label` 或关联 `label`；状态提示选对 `role`（`alert` 用于错误，`status` 用于普通状态）。
- 文案走 i18n（`t` 宏），不在组件里写死中文或英文。
- 会话标题、侧栏和用户消息正文统一用 `PromptReferenceContent` 展示技能和文件引用，文件引用显示文件名与对应类型图标。
- 改动后跑 `pnpm -r --filter @pi-desktop/ui --filter @pi-desktop/web --filter @pi-desktop/ui-docs exec tsc --noEmit`，并在浅色和深色下各看一遍。

Don't：

- 不写十六进制颜色、`rgb()`、`bg-gray-*`、`dark:`。
- 不写 `h-7`、`rounded-[10px]`、`text-[15px]` 这类任意值去绕过刻度。
- 浮层不用半透明背景和 `backdrop-blur`。
- 不在页面里重新实现按钮、弹窗、下拉、提示条。
- 不为兼容旧样式保留重复组件；组件被替代就删除旧的，并迁移全部调用方。
- 不在一个文件里堆放多个功能；页面只负责组合，数据与逻辑放到各自模块。
- 不加 demo 或占位内容；每个界面都按需求做成可用于生产的状态，含加载、空状态和错误状态。
