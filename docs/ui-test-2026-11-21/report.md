# Pi Desktop UI / 交互 / 消息结构测试报告

- 被测站点：`http://127.0.0.1:5173/`
- 测试日期：2026-11-21
- 测试方式：真实浏览器操作 + 可访问性树读取 + 截图 + DOM / 计算样式测量
- 说明：本报告只记录问题与需求建议，不包含代码修改。截图位于同目录 `images/`。

## 一、结论摘要

Pi Desktop 已经具备完整的“项目 / 会话 / 消息流 / Composer / 模型选择 / 设置 / 右侧标签页”骨架，Markdown、代码块、表格、工具折叠、停止生成、搜索、主题切换都能工作。当前主要问题集中在三块：

1. **稳定性与状态保持**：刷新后不恢复上次会话，模型选择在切换会话或刷新后丢失；流式结束后滚动位置经常差几十像素，最后一行被输入框遮挡。
2. **消息与工具调用的信息密度**：Pi 目前只有纯文本 + 一行“运行了命令”，展开后仅显示 `bash`，缺少命令、输出、耗时、退出码。
3. **Composer 与设置完整度**：Pi 目前只有图片 / 项目、模型选择和少量设置项。

本次共记录 **12 个可复现问题**（P1 4 个、P2 5 个、P3 3 个）和 **20 项功能建议**（P0 6 / P1 7 / P2 7）。需求已按 Pi SDK 1.6 的实际能力重新核对：语音输入 / 语音对话、插件市场列为暂缓项，分享链接和通用文件上传列为后置项，均不计入本轮建议数量。

## 二、测试环境与方法

| 项目 | 值 |
| --- | --- |
| 站点 | Vite 开发服务 `127.0.0.1:5173` |
| 浏览器 | Google Chrome（真实用户窗口） |
| 测试视口 | 1235 × 728（内容区 955 × 682） |
| Pi 主题 | 深色 / 浅色均测试 |
| 数据 | 使用本地已有会话，并新增两条测试消息（Markdown 渲染、停止生成） |

使用的操作方式：

- 浏览器语义操作：点击、输入、滚动、快捷键、读取可访问性树。
- DOM 测量：`getBoundingClientRect()`、`getComputedStyle()`、滚动容器 `scrollTop / scrollHeight / clientHeight`。

## 三、功能覆盖矩阵

| 功能 | Pi Desktop |
| --- | --- |
| 新聊天 | 有，侧栏 / 顶部入口 |
| 会话列表 | 有“最近”，按时间平铺 |
| 项目 | 有“项目”区，但当前显示“暂无项目” |
| 搜索 | `⌘K`，支持操作 / 聊天 / 已归档 |
| 消息流 | 用户气泡 + 助手 Markdown |
| 工具调用 | 折叠摘要，展开仅工具名 |
| Markdown | 标题、列表、表格、代码块、引用、链接 |
| 模型选择 | 两步弹层，模型列表 + 推理滑杆 |
| 附件 | 图片、项目 |
| 语音 | 仅有“朗读”回复 |
| 设置 | 常规、外观、通知、快捷键、已归档 |
| 右侧面板 | 浏览器标签页（地址栏 / 前进后退 / 刷新） |
| 分享 / 导出 | 无 |
| 快捷键 | 可查看、录制、清除、恢复默认 |

## 四、交互差异

### 4.1 首页与新建聊天

Pi 首页是“左栏导航 + 最近会话 + 中央 Composer”，中央标题为“你想让我们构建什么？”。

Pi 的 Composer 第二行是“此计算机 / 选择项目”。

### 4.2 会话切换与状态

- Pi 切换会话后，**模型选择会重置为“Pi 默认模型”**。
- Pi 刷新页面后回到首页，不恢复上次打开的会话。
- Pi 的“最近”列表只显示标题，不显示项目归属、时间分组或未读状态。

### 4.3 搜索

Pi 的 `⌘K` 搜索可以打开，支持“全部 / 操作 / 聊天 / 已归档”，输入“你好”后回车可以直接打开会话。

问题在于：

- 搜索结果行的长标题在视觉上直接被裁断（见 5.4），没有省略号。
- 结果项在可访问性树中没有可操作 ref（`listboxoption` 无 ref），只能靠文本定位。

### 4.4 模型与推理强度

Pi 的模型选择是两步：

1. 点 Composer 里的模型按钮，弹出“Pi 默认模型 / 重置为默认”；
2. 再点“选择模型”，才出现搜索框和模型列表；选完模型才出现“推理强度”滑杆。

Pi 的滑杆只有三个无标签圆点，没有当前值，也没有“推理强度”文案。

### 4.5 右侧面板

Pi 的右侧面板可以打开浏览器标签页，带地址栏、前进 / 后退 / 刷新、外部浏览器打开。当前问题：

- 打开右侧面板会让中间消息列变窄并重新排版，滚动位置没有重新贴底，最后一段被 Composer 遮挡（见 BUG-01）。
- 面板开关是瞬间出现 / 消失，没有宽度或透明度过渡。

## 五、组件样式与动画差异

### 5.1 布局与比例

| 维度 | Pi Desktop |
| --- | --- |
| 左侧导航 | 48px 图标栏 + 约 242px 会话栏 |
| 顶部 | 文件夹图标 + 标题 + 返回 / 前进 |
| Composer | 约 736 × 90，圆角 22px |
| 内容列 | 最大约 736px |
| 用户气泡 | 圆角 16px，内边距 10 × 16 |

Pi 的左侧图标栏只有“首页 / 设置”。

### 5.2 颜色与字体

Pi 默认深色，浅色模式可用。

实测 Pi 浅色模式：

- 助手正文：`14px / 22.75px`
- 用户气泡：`16px / 24px`
- 侧栏会话标题：`13px / 18.57px`
- 用户气泡底色：`rgb(232, 243, 254)`，文字 `rgb(12, 39, 74)`

也就是说，**同一条对话里用户消息比助手回复大 2px**，视觉层级不一致。

### 5.3 动画

实测与观察：

- 侧栏折叠：宽度从 290px 直接变为 0px，50ms 时已经是 0px；shell 的 `transition-duration` 为 `0s`。没有宽度过渡。
- 按钮：`opacity / color` 有 `0.15s` 过渡，这是目前最主要的动画。
- 模型弹层、搜索弹窗、项目菜单：未观察到入场动画（`animation-name: none`，弹层瞬间出现）。
- 会话标题：使用 `MarqueeText`，**悬停时横向滚动**，而不是省略号；滚动速度约为 `2 × fontSize / 秒`。
- 发送按钮：发送时从箭头直接切成方块停止按钮，没有形变过渡。
- 主题切换：瞬间切换，没有颜色过渡。

### 5.4 会话标题截断

Pi 的 `MarqueeText` 在静息状态下是 `white-space: nowrap` + `overflow: visible`（由外层裁剪），没有 `text-overflow: ellipsis`，也没有 `title` 提示。结果：

- “请输出一个 Markdown 测试：…” 显示成 “请输出一个 Markdown 测试：-”（末尾被硬切）；
- “请依次做三件事，每件事都必须…” 在侧栏直接截断；
- 搜索弹窗中的长标题同样被裁断。

## 六、AI 回复消息结构差异

### 6.1 消息结构

| 结构 | Pi Desktop |
| --- | --- |
| 轮次头部 | 仅“完成 + 有工具 + 有 finishedAt”时显示“用时 N”；普通回复不显示 |
| 助手正文 | Markdown，14px |
| 工具调用 | 一行“运行了命令”，展开只有 `bash` |
| 文件变更 | 有 `FileChangesCard` 组件（本次未触发） |
| 网页 / 文件预览 | 无 |
| 链接 | 普通 `<a target="_blank">` |
| 操作行 | 复制、赞、踩、朗读 |
| 分支 | 无 |
| 停止 | “你在 1 秒后停止了”，无操作行 |
| 更多操作 | 无 |

### 6.2 实际截图

Pi 的普通对话：用户消息与助手消息之间没有“用时”头，助手操作行位于正文下方，时间 `9:40` 以极小字号贴在操作行右侧。

![Pi 对话浅色](images/pi-chat-light.png)

Pi 的工具展开：点击“运行了命令”后只出现一行 `bash`，没有实际命令、输出、目录、耗时、退出码。

![Pi 工具展开](images/pi-tool-expanded.png)

### 6.3 时间显示

- Pi：每次用户消息前有“今天 9:40”分隔；助手消息底部还有 `9:40` 小字；时间在每条消息上重复。

Pi 的时间信息更密，但会打断阅读节奏。

## 七、缺陷清单

严重度定义：**P1** 影响核心流程或数据状态；**P2** 明显影响体验但可绕过；**P3** 细节、可访问性或一致性问题。

### BUG-01（P1）流式输出 / Markdown 渲染后没有真正贴底，最后一行被 Composer 遮挡

**复现**

1. 打开“你好”会话；
2. 发送“请写一篇 2000 字的文章，主题是隐私与安全。”；
3. 等待回复，或在长 Markdown 回复后观察底部。

**实际**

- 滚动容器 `scrollTop = 125`，但 `max = 161`，差 36px；
- 最后一段 `bottom = 640`，Composer `top = 622`，最后一行有 18px 被遮住；
- 打开右侧面板后更明显：`scrollTop = 758.5`，`max = 850`，最后一段 `bottom = 695`，Composer `top = 622`。

![Markdown 回复底部被遮挡](images/pi-markdown.png)

**期望**

每次消息增量、Markdown 重新排版、右侧面板宽度变化、Composer 高度变化后，都应重新计算并贴底；Composer 上方应有足够的底部安全区。

**疑似原因**

- `packages/web/src/features/conversation/message-list.tsx:14-19` 只在 `messages.length / last.content / last.tools` 变化时设置 `scrollTop = scrollHeight`；
- 没有 `ResizeObserver` 或 `requestAnimationFrame` 二次校正，代码块 / 链接 / 表格渲染后高度增加时不会再次贴底；
- `NEAR_BOTTOM_PX = 120` 的阈值让“接近底部”时也可能停在距底部 120px 以内。

### BUG-02（P1）“聚焦当前聊天”没有聚焦聊天，实际滚动侧栏

**复现**

1. 打开任意会话；
2. 点击右上角“聚焦当前聊天”按钮；
3. 检查 `document.activeElement`。

**实际**

`activeElement` 仍是该按钮本身；输入框没有获得焦点。

**期望**

至少聚焦当前会话的 Composer；如果产品意图是“定位到侧栏当前会话”，应改名并给出提示。

**源码**

`packages/web/src/features/sidebar/sidebar-header.tsx:26-35`：点击时执行的是
`document.querySelector('[data-app-action-sidebar-thread-selected="true"]')?.scrollIntoView({ block: "center" })`。

### BUG-03（P1）模型选择不持久：切换会话 / 前进后退 / 刷新后回到“Pi 默认模型”

**复现**

1. 在“你好”会话选择 `DeepSeek V4.1 Flash`；
2. 切到另一个会话，再切回；
3. 或刷新页面。

**实际**

Composer 标签恢复为“Pi 默认模型”，之前选择的模型和推理强度丢失。

**期望**

至少按会话保存模型 / 推理强度；刷新后恢复。

**源码线索**

`packages/web/src/features/composer/model-picker/index.tsx` 从 `useWorkspaceStore` 读写 `model / effort`，store 初始值为 `null`，目前没有看到会话级或持久化恢复逻辑。

### BUG-04（P1）刷新 / 重启后不恢复上次打开的会话

**复现**

1. 打开“你好”会话；
2. 刷新页面。

**实际**

回到首页“你想让我们构建什么？”，没有恢复“你好”。

**期望**

按 `docs/v1-requirements.md` 的验收要求，重启后应重新打开项目和会话；至少恢复上次 active thread 和滚动位置。

### BUG-05（P2）停止生成时末尾出现 U+FFFD 替换字符

**复现**

1. 发送一条长回复请求；
2. 约 0.7 秒后点击“停止生成”；
3. 查看最后一段文字。

**实际**

最后一段以“不被窃取或�...”结束，出现 `�`（U+FFFD）。

![停止生成后的乱码](images/pi-stopped.png)

**期望**

取消时截断到完整 UTF-8 字符边界，不显示替换字符；状态提示保留“已停止”。

**疑似原因**

- 流式 chunk 在多字节字符中间被取消，前端直接拼接了不完整字节；
- 需要在 core / protocol 层做 UTF-8 安全截断，或在渲染前清理末尾 U+FFFD。

### BUG-06（P2）侧栏折叠没有宽度动画

**实测**

- 折叠前 `--app-shell-left-panel-width: 290px`；
- 点击后 50ms 已变为 `0px`；
- shell 的 `transition-duration` 为 `0s`，只有按钮有 `0.15s` 的 opacity / color 过渡。

**期望**

侧栏宽度用 `160–200ms ease` 过渡，消息列同步 reflow，而不是瞬间跳变。

**源码**

`packages/web/src/features/shell/app-shell.tsx` 使用 `--app-shell-animated-left-panel-width` 控制宽度，但外层 shell 的 `transition-duration` 为 `0s`。

### BUG-07（P2）长会话标题硬裁断，没有省略号或 tooltip

**实测**

- `white-space: nowrap`；
- `text-overflow: clip`；
- 无 `title`；
- 依赖 `MarqueeText` 悬停横向滚动。

**期望**

静息状态使用省略号 + `title`；悬停滚动作为可选增强，且应有延迟，避免鼠标扫过时标题乱动。

**源码**

`packages/ui/src/components/marquee-text.tsx`：`white-space: nowrap`、外层裁剪，溢出时只设置 `--marquee-duration / --marquee-scroll-distance`。

### BUG-08（P2）推理强度滑杆没有可见标签和当前值

**复现**

1. 打开模型选择；
2. 选择任意具体模型；
3. 观察“推理强度”区域。

**实际**

只有一个三点滑杆，没有“推理强度”文字、没有“低 / 中 / 高”标签、没有当前值；可访问性树中该 `slider` 也没有名称。

**期望**

显示“推理强度：高”之类的值，三个档位有文本标签；滑杆有 `aria-label` / `aria-valuetext`。

**源码**

`packages/web/src/features/composer/model-picker/effort-view.tsx` 给 `StepSlider` 传了 `label="推理强度"` 和 `valueText`，但 `StepSlider` 没有可见文字；`packages/ui/src/components/step-slider.tsx` 只把它们放在 ARIA 属性上。

### BUG-09（P2）工具调用详情几乎为空

**复现**

1. 打开包含工具调用的会话；
2. 点击“运行了命令”展开。

**实际**

展开后只有一行 `bash`，没有实际命令、工作目录、stdout / stderr、耗时、退出码。`ToolRow` 本身已经支持 `ShellBlock`、diff、文件链接，但现有 `ToolActivity` 只有 `name: "bash"`，没有 `command / output`，所以退化成一行工具名。

**期望**

工具事件必须保证包含：命令、cwd、状态、耗时、输出摘要；长输出可折叠、可复制；文件编辑显示 diff。旧数据缺失字段时，UI 应明确显示“无命令详情”，而不是只显示 `bash`。

**源码**

`packages/web/src/features/conversation/tool-row.tsx` 的 `bash` 分支使用 `command ?? "bash"`，只有存在 `command` 时才渲染 `ShellBlock`。

### BUG-10（P3）附件入口命名与菜单不一致

**复现**

点击 Composer 左下角“+”（`aria-label="添加文件等内容"`）。

**实际**

菜单只有“添加图片”“添加项目”，没有“添加文件”。

![Pi 附件菜单](images/pi-attach-menu.png)

**期望**

菜单包含文件、图片、项目；或把 aria-label 改为“添加图片或项目”，避免承诺不存在的文件能力。

**源码**

`packages/web/src/features/composer/add-menu.tsx` 只有 `添加图片` 和 `添加项目` 两个 `MenuItem`。

### BUG-11（P3）快捷键设置在首屏被截断

**复现**

打开“设置 → 键盘快捷键”。

**实际**

最后一行“归档聊天”被弹窗底部裁掉，首屏看不到完整列表；滚动条不可见。

![快捷键列表底部被裁](images/pi-settings-shortcuts.png)

**期望**

内容区有明确的滚动提示和底部内边距；或在弹窗高度不足时缩短行高 / 分组。

### BUG-12（P3）可访问性语义不完整

观察到的点：

- 主题选择在可访问性树中是普通 `group` + 文本，没有 `radio` 语义；
- 推理强度滑杆没有名称；
- 搜索弹窗的结果项是 `listboxoption` 但没有可操作 ref；
- 会话标题的 marquee 容器没有 `title`，读屏只能读到被裁剪的文本。

**期望**

补齐 `role="radiogroup" / "radio"`、`aria-label`、`aria-valuetext`、结果项可聚焦与 `aria-selected`。

### 补充观察（非缺陷，建议产品确认）

- 在消息列表滚到顶部后发送新消息，视图不会跳到新消息；如果这是“保持阅读位置”的有意设计，建议在 Composer 附近出现“有新消息”提示；否则发送后应贴底。
- 停止生成后的消息没有操作行（复制 / 重试），用户只能手动重新输入；建议至少提供“复制”和“重试”。
- 在 1235 × 728 下，设置弹窗内容区留白较大，多数分区（外观 / 通知 / 快捷键）只有 1 行设置项。

## 八、需求可行性核对（Pi SDK 1.6 / 当前架构）

先回答“Pi 是否支持”：**核心 Agent 能力支持度很高，报告里多数需求不是 Pi 做不到，而是 pi-desktop 还没有把 SDK 能力接到 UI、协议和持久化上。**

核对依据：

- Pi SDK 1.6.0 的 `dist/core/agent-session.d.ts`、`dist/core/session-manager.d.ts`、`dist/core/sdk.d.ts`，以及 `docs/sdk.md`、`docs/sessions.md`、`docs/session-format.md`、`docs/settings.md`。
- 当前仓库的 `packages/core/src/chat/*`、`packages/core/src/sessions/*`、`packages/protocol/src/*`，以及对应的 Web 功能模块。

状态说明：

- ✅ 已支持且仓库已用上。
- 🟡 SDK 或当前架构已经有底层能力，缺 UI、协议、持久化或展示。
- 🔴 当前没有，需要新增应用层能力；不等于 Pi 的模型能力做不到。
- ⏸ 按本次范围暂缓，不计入功能建议。

### 8.1 能力对照表

| 需求 | Pi SDK 1.6 / 当前架构 | pi-desktop 现状 | 结论 |
| --- | --- | --- | --- |
| 恢复上次会话 | `SessionManager.open()`、`continueRecent()`、`findById()`；会话 JSONL 与 `sessionFile` 可长期保存 | 会话文件已记录，`threads.messages` 可读取；`activeThreadId` 只在内存 | 🟡 启动时恢复 active thread 即可 |
| 刷新 / 重启后恢复滚动位置、草稿 | SDK 不负责 UI 状态；Zustand / SQLite 可保存 | 草稿和图片在内存，滚动位置未保存 | 🟡 纯前端持久化 |
| 模型与推理强度持久化 | `model_change`、`thinking_level_change` 写入会话分支；`createAgentSession()` 在未显式传值时自动恢复；`setModel()` / `setThinkingLevel()` 会记录选择 | UI 的 `model` / `effort` 是全局状态，切会话或刷新后不读回服务端 | 🟡 SDK 已支持，改成按会话读取 / 写入 |
| 消息重试、编辑、分支、复制 | `SessionManager.branch()`、`forkFrom()`、`createBranchedSession()`；`AgentSession.navigateTree()`、`getUserMessagesForForking()` | 消息上没有操作菜单 | 🟡 新增协议与菜单即可实现 |
| 富工具卡片 | `tool_execution_start` / `tool_execution_end` 带参数、结果与 `durationMs`；结果可含 `patch`、`diff`、输出与截断信息 | `ToolActivity` 已有 `command` / `output` / `diff` / `patch`，`ToolRow` 也支持展开；旧消息或部分工具可能没有字段 | 🟡 补耗时、数据兼容与卡片展示，不是 API 缺失 |
| 图片输入 | `prompt({ images })` 接收 `ImageContent`；模型 `input.includes("image")` 已有校验 | Composer 已支持图片 | ✅ |
| 本地文件引用 | 没有专门 attachment API；可以把绝对路径作为上下文，由 `read` 工具读取 | 附件菜单只有图片和项目 | 🟡 建议先做“文件引用”，不是上传 |
| 通用文件上传 | SDK 只接受图片；没有任意文件附件、存储或上下文注入协议 | 无 | 🔴 需要自定义上传、存储和模型上下文策略 |
| 权限模式 | 没有内置“每次批准”开关；可用 `tools` / `excludeTools` 控制工具集，或用 extension 的 `tool_call` + `ctx.ui.confirm()` 做审批 | 当前使用默认 read / bash / edit / write 工具集，无权限选择 | 🟡 只读 / 可编辑可用工具集实现；完全访问 + 审批需新增内置权限扩展 |
| 项目 / 置顶 / 归档 / 删除 | 项目与会话是 pi-desktop 自有 SQLite 能力，不依赖 SDK | 已有项目、置顶、归档、删除、分区；缺移动到项目、拖拽排序、置顶区拖拽 | 🟡 大部分已有，补协议和交互 |
| 搜索增强 | 搜索是前端能力，不依赖 SDK | 已有 ⌘K、操作 / 聊天 / 已归档分类；缺项目 / 时间过滤、键盘高亮、可访问性 ref | 🟡 |
| 设置中心补全 | Pi `SettingsManager` 支持大量设置；应用偏好由项目 SQLite 管理 | 只有主题、回车发送、通知、快捷键、已归档 | 🟡 先补应用设置，再选择性暴露 Pi 设置 |
| 用量与上下文 | `getSessionStats()` 返回 token / cost / contextUsage；`getContextUsage()` 返回 tokens / contextWindow / percent | 协议和 UI 都未暴露 | 🟡 |
| 导出 | `exportToHtml()`、`exportToJsonl()` 可直接生成文件 | 无 | 🟡 加 server RPC 与保存对话框 |
| 分享链接 | SDK 没有导出 `/share`；Pi CLI 的分享依赖 GitHub gist 或 Radius 账号 | 无 | 🔴 需要外部服务与账号，建议先做导出 |
| 右侧文件预览 / diff | 工具结果已有 path / patch / diff；读取任意文件需要应用新增 FS 协议 | 右侧只有浏览器与终端；已有 `FileChangesCard` 但未接完整预览 | 🟡 |
| 定时任务 | 没有调度 API；可以在 server 用定时器创建 session 并 `prompt()` | 无 | 🔴 应用层自建调度与任务状态 |
| 代码审查工作流 | 没有审查原语；可基于工具 diff / patch 和会话构建 | 无 | 🟡 基于现有 diff 能力扩展 |
| 站点预览 | 不需要 SDK；已有内嵌浏览器标签 | 右侧浏览器可打开本地 URL | ✅ 基础已有，补项目快捷入口即可 |
| 团队 / 多 Agent | 同进程可以创建多个 `AgentSession`；没有编排、队列、工作树隔离 | 单会话 | 🔴 需要自建调度与隔离 |
| 通知中心 | 应用自有能力 | 只有回复完成通知开关 | 🟡 |
| 远程与移动 | `protocol` / `client` 可复用；服务端目前默认本地 | 无远程入口 | 🟡 需要网络暴露、鉴权和会话恢复 |
| 国际化与无障碍 | UI 层能力 | 中文硬编码，部分控件缺少可访问名称 | 🟡 |
| 语音输入 / 语音对话 / 朗读 | Pi SDK 没有 STT / TTS / 语音会话 API | 只有“朗读回复”入口 | ⏸ 本轮不做 |
| 插件 / 技能市场 | Pi 有 extension / package / skill 体系；当前 `noExtensions: true`、`packages: []` | 无插件 UI | ⏸ 插件本轮不做；技能能力可后续单独评估 |

### 8.2 关键结论

1. **会话恢复和模型持久化不是 Pi 的短板。** `SessionManager` 已经能打开历史文件，`model_change` / `thinking_level_change` 也已经写进会话分支。当前 BUG-03 / BUG-04 更像是 pi-desktop 没有把“最近会话”和“当前模型”接到启动流程和会话状态里。
2. **修模型持久化时要避免全局状态串会话。** 当前 `Chat.prepare()` 会把 Web 全局 `model` / `effort` 传给新 session；如果 UI 状态跨会话残留，就可能覆盖该会话在 transcript 里的选择。正确做法是打开会话时从服务端读回该分支最后一次 model / thinking 选择，发送时再显式写入。
3. **工具卡片的数据基础已经具备。** 协议里已经有 `command`、`output`、`diff`、`patch`，`tool-status.ts` 也会从工具入参和结果里提取字段；`tool_execution_end` 还提供 `durationMs`。BUG-09 更像旧消息兼容或展示层问题，不是“Pi 不提供命令和输出”。
4. **语音和插件不在本轮范围。** 语音需要额外接 STT / TTS 服务或系统能力，Pi SDK 没有对应 API；插件虽然 Pi 支持，但当前仓库主动关闭了 extension 加载，而且本轮明确暂缓。
5. **通用文件上传要拆成两层。** 图片已经完整支持；任意文件上传不是 Pi 的能力，建议先做“本地文件引用”，把路径交给 Agent 读取，再评估是否真的需要上传和持久化。

### 8.3 真正需要新增的能力

- **UI 状态持久化**：`activeThreadId`、每个会话的草稿、滚动位置、右栏状态。可放在 SQLite 或 localStorage / sessionStorage，按会话隔离。
- **协议扩展**：消息重试 / 编辑 / 分支、会话导出、用量查询、文件读取、权限选择。协议仍按 `packages/protocol` 的 JSON-RPC 约定声明和校验。
- **会话级模型状态**：打开会话时读回 `model_change` / `thinking_level_change`，不要只依赖全局 Zustand。
- **权限策略**：只读 / 可编辑 / 完全访问先映射到工具集；如果需要逐次确认，再加内置权限扩展和 server 发起的审批请求。
- **文件预览**：新增受控的 `files.read` / `files.diff` 能力，限制在项目目录内，避免把任意路径读取暴露给 Web 端。
- **定时任务 / 多 Agent**：都需要应用层调度、任务状态、失败重试和资源隔离，不能只靠一次 `prompt()`。

## 九、作为需求方：建议增加的功能（按可行性排序）

以下只保留本轮可落地的需求；语音和插件单独列为暂缓项，通用文件上传和分享链接列为后置项。优先级仍按“对 Pi Desktop 的价值 / 实现成本”排序。

P0 的 6 项里，只有滚动修复是纯 UI；其余 5 项都有 SDK 基础能力。P1 的 7 项均可在现有架构内完成。P2 的定时任务和多 Agent 需要应用层编排，成本最高。

### P0：下一版必须补

| 功能 | 可行性 | 验收标准 |
| --- | --- | --- |
| 会话状态恢复 | 🟡 SDK 已有恢复能力，补启动流程与 UI 状态 | 刷新 / 重启后恢复 active thread、滚动位置、草稿、模型与推理强度 |
| 模型与推理按会话持久化 | 🟡 `model_change` / `thinking_level_change` 已存在 | 切换会话、刷新、重启后保持；A / B 两个会话的选择互不串 |
| 修复滚动与 Composer 安全区 | ✅ 纯 UI | 任意 Markdown、右栏宽度、Composer 高度变化后，最后一条消息完整可见 |
| 富工具卡片 | 🟡 协议字段已有，补数据与展示 | 命令卡显示命令、耗时、输出摘要 / 截断标记；文件卡显示 diff；失败 / 中断有明确状态。cwd / 退出码如需展示要额外补工具元数据 |
| 消息操作完整化 | 🟡 `branch` / `navigateTree` 可实现 | 用户消息可编辑重发；助手消息可复制、重试、分支 |
| 本地文件引用与图片输入 | ✅ 图片 / 🟡 文件引用 | 支持粘贴、拖拽图片；选择本地文件后插入路径，Agent 能通过 `read` 读取 |

### P1：明显提升可用性

| 功能 | 可行性 | 验收标准 |
| --- | --- | --- |
| 权限模式 | 🟡 工具集可实现，审批需内置扩展 | 只读 / 可编辑 / 完全访问三档；危险命令可确认；当前档位在 Composer 可见 |
| 项目与会话管理 | 🟡 大部分已有 | 支持移动到项目、拖拽排序、置顶区、项目内新建会话、批量归档 |
| 搜索增强 | 🟡 前端过滤即可 | 支持按项目、时间、归档过滤；结果行有键盘高亮和可访问性 ref |
| 设置中心补全 | 🟡 项目偏好 + Pi 设置 | 至少补字号 / 密度、语言、通知粒度、数据清理、快捷键冲突检测 |
| 用量与上下文 | 🟡 `getSessionStats()` / `getContextUsage()` | 显示当前会话 token、上下文占比、模型限制、压缩提示 |
| 导出 | 🟡 `exportToHtml()` / `exportToJsonl()` | 支持导出 Markdown / HTML / JSONL，使用系统保存对话框 |
| 右侧文件预览与 diff | 🟡 工具 patch + 新增 FS 协议 | 点击工具卡文件直接预览；diff 可审查；与消息位置联动 |

### P2：中期能力

| 功能 | 可行性 | 说明 |
| --- | --- | --- |
| 定时任务 | 🔴 应用层自建 | 定时运行 Agent、定时汇总、后台任务状态；SDK 只负责单次会话 |
| 代码审查工作流 | 🟡 基于现有 diff | 选择 diff、逐行评论、生成审查报告、应用到工作树 |
| 站点预览 | ✅ 基础已有 | 项目本地 URL 一键预览、刷新、外部打开；不做云端部署 |
| 团队 / 多 Agent | 🔴 需自建编排 | 子 Agent、并行任务、工作树隔离、任务看板；SDK 可多开 session，但没有编排 |
| 通知中心 | 🟡 | 完成 / 失败 / 需要审批的通知聚合，支持跳转到对应消息 |
| 远程与移动 | 🟡 架构可复用 | 通过 `protocol` / `client` 复用，补网络暴露、鉴权和会话恢复 |
| 国际化与无障碍 | 🟡 | 中英文、键盘导航、读屏、颜色对比度、减少动态效果 |

### 暂缓 / 后置项（本轮不做）

| 需求 | 结论 | 原因 |
| --- | --- | --- |
| 语音输入 / 语音对话 / 朗读 | ⏸ | Pi SDK 没有 STT / TTS / 语音会话 API，需要额外服务和权限，本轮不做 |
| 插件 / 技能市场 | ⏸ | Pi 有 extension / package / skill 体系，但当前仓库关闭了 extension 加载；按本轮范围不做 |
| 分享链接 | 🔴 | SDK 未导出 `/share`，Pi CLI 依赖 gist / Radius；先做本地导出更稳 |
| 通用文件上传 | 🔴 | Pi 只接受图片；先做文件引用，避免引入上传、存储和上下文注入的复杂度 |

## 十、建议修复顺序

1. **先修 BUG-01 / BUG-03 / BUG-04**：这三个直接影响“继续上一次工作”的核心体验。
2. **再修 BUG-02 / BUG-05 / BUG-06**：聚焦、停止、侧栏动画属于高频操作反馈。
3. **随后补 BUG-07 / BUG-08 / BUG-09**：标题、推理强度、工具详情影响可读性和信任感。
4. **最后处理 P3 与可访问性**：附件命名、快捷键列表、语义角色。

## 十一、验收建议

- 用同一条长 Markdown 回复（含代码块、表格、链接）验证：滚动到底后最后一行完整可见；打开 / 关闭右侧面板后仍然完整可见。
- 选择模型 → 切换会话 → 返回 → 刷新 → 重启，模型与推理强度保持一致。
- 刷新 / 重启后恢复上次会话与滚动位置。
- 停止生成后检查末尾没有 `�`，并且可以重试。
- 用键盘 Tab 走完 Composer、模型弹层、搜索弹窗、设置弹窗，检查焦点顺序和可访问性名称。
- 在 800px / 1024px / 1440px 三种宽度下检查侧栏、Composer、消息列的换行和遮挡。

## 十二、测试限制

- 本次在 Chrome 中访问 Vite 开发站点；Electron 桌面壳未单独复测。两者共用 `packages/web`，上述前端问题大概率同样存在，但建议在桌面壳再跑一遍 BUG-01 / BUG-04。
- 未做性能 profiling、长会话压力测试和弱网 / 断线重连测试。

## 附录：截图索引

| 截图 | 说明 |
| --- | --- |
| `images/pi-home-dark.png` | Pi 深色首页 |
| `images/pi-chat-light.png` | Pi 浅色会话 |
| `images/pi-markdown.png` | Pi Markdown 渲染（底部被遮挡） |
| `images/pi-model-list-dark.png` | Pi 模型列表 |
| `images/pi-model-selected-light.png` | Pi 选择模型后的推理滑杆 |
| `images/pi-stopped.png` | Pi 停止生成后的乱码 |
| `images/pi-right-panel.png` | Pi 右侧浏览器面板 |
| `images/pi-settings-appearance.png` | Pi 外观设置 |
| `images/pi-settings-shortcuts.png` | Pi 快捷键设置底部裁切 |
| `images/pi-tool-expanded.png` | Pi 工具调用展开 |
| `images/pi-attach-menu.png` | Pi 附件菜单 |
| `images/pi-project-menu.png` | Pi 项目选择菜单 |
| `images/pi-search.png` | Pi 搜索弹窗 |
