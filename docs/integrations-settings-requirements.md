# Pi Desktop 集成设置需求

**状态**　待实现

**范围**　设置 → Agent 资源 → 集成，包含 MCP 与技能

## 1. 背景与目标

在同一个设置页查看和启停 Pi 已发现的 MCP 服务器与技能。设置页、Composer 和会话运行时应使用同一资源上下文，并在下一轮运行中体现已保存的变更。当前工作区已有集成入口、标签与资源接口，本规格定义它们需要满足的结构、行为及验收条件。

## 2. 布局与交互基准

以下规格覆盖集成列表、MCP 详情、技能详情和技能菜单。尺寸以本文记录的测量值为准，颜色与控件使用 Pi 设计系统。

在 Chromium 156 通过本地 HTTP 加载裁剪副本，禁用脚本及外部资源。页面稳定后读取 `getComputedStyle` 和 `getBoundingClientRect`。列表基准为 1523 × 838 CSS px、DPR 1，展开态基准为 1470 × 838 CSS px、DPR 2，均为默认缩放、macOS、LTR、浅色。展开态另复核窄屏、深色和减少动态效果。菜单静态坐标来自 Radix 的内联布局快照，窄屏验收应由 Pi 运行时重新锚定。

附录 A 记录六份导出的相关结构，附录 B 记录生效的 selector 和计算值。新导出保留源 DOM 的 `class`、空属性和布尔属性原值，资源名称、描述及隐藏文本等内容使用脱敏字段占位。记录其节点和语义，有效样式以实际级联为准。切换、返回、写入和焦点恢复的运行时规则由本规格定义。

## 3. 能力边界

仓库在 [pnpm-workspace.yaml](../pnpm-workspace.yaml) 锁定 `@earendil-works/pi-coding-agent` 的版本。SDK 证据以 `packages/core/node_modules/@earendil-works/pi-coding-agent/dist/` 下的类型声明和实现为准。

| 需求点 | Pi SDK / 当前仓库证据 | 本阶段决定 |
| --- | --- | --- |
| MCP 发现与启停 | SDK `extensions/mcp/config.d.ts`、`config.js` 提供 `loadMcpConfig` 与 `updateMcpServerConfig`。Core 以 SDK 内部模块读取、合并、写回，协议已有 `mcp.list`、`mcp.setEnabled`。 | **Pi 已支持**基本读写。**需要适配**会话上下文、过期写入识别和失败状态。 |
| MCP 状态与工具 | `resources/mcp.ts` 使用 `McpServerConnection` 做有截止时间的探测，同一 `cwd + trust` 的在途读取合并，单次探测后关闭连接。响应已有状态枚举、工具名与 `invalid`。 | **Pi 已支持**探测快照。**需要适配**详情呈现与重新探测。 |
| MCP 在会话中生效 | `chat/runtime.ts` 每轮建运行时，`full` 下接入支持 `direct` 或存在 `direct` 单工具配置的服务器。现有实现关闭 codemode 自动启用。探测返回的是服务器报告的工具名。 | **Pi 已支持**现有运行时边界。详情描述为探测结果，模型可用工具按运行模式和 SDK 暴露规则确定。 |
| 技能发现与项目可信 | SDK `core/resource-loader.d.ts`、`resource-loader.js`、`package-manager.js`、`skills.d.ts` 提供 `DefaultResourceLoader`、`getSkills`、`skillsOverride`、来源和诊断。Core 的 `sessionResources` 屏蔽扩展及包安装，按 `ProjectTrustStore` 决定项目可信。 | **Pi 已支持**发现。保留 SDK 顺序、同名冲突规则、来源和可信边界。 |
| 技能启停 | SDK 支持发现配置和运行时过滤。仓库已有逐项停用策略 `Skills.createOverride`、`SqliteSkillPolicy` 和 `skills.setEnabled`。发送和重发经过 `Chat.prepare`，Composer 按 `enabled` 过滤。 | **应用层补齐**沿用现有策略，补齐并发更新、重连及各入口缓存一致性。 |
| MCP 整页只读详情 | `mcp.list` 返回 `name`、`scope`、`transport`、`enabled`、`status`、`tools` 和列表诊断标记。 `mcp.setEnabled` 仅提供启停写入。 | **需要适配**设置内页、返回和刷新状态。用同一列表快照呈现可公开字段，「重新探测」复用 `mcp.list`，详情无配置写入。 |
| 技能详情与菜单 | `skills.list` 返回名称、描述、来源、启停、`disableModelInvocation` 与原始 `filePath`。启停已有 `skills.setEnabled`。共享 UI 已有 Radix Dialog 和 DropdownMenu 包装。 | **需要适配**Dialog 布局、滚动和焦点、菜单锚定与安全字段。正文展示现有技能元数据，路径需安全映射。 |
| 其它集成 | SDK 的其它 MCP、扩展与认证能力超出此设置页范围。 | **暂缓或剔除**，见第 9 节。 |

仓库证据见 [协议](../packages/protocol/src/features.ts)、[RPC 处理器](../packages/server/src/rpc/handlers.ts)、[后端装配](../packages/server/src/server.ts)、[MCP Core](../packages/core/src/resources/mcp.ts)、[技能 Core](../packages/core/src/resources/skills.ts)、[资源加载](../packages/core/src/sessions/pi-sessions.ts)、[会话运行时](../packages/core/src/chat/runtime.ts)、[发送与重发](../packages/core/src/chat/chat.ts)、[SQLite 策略](../packages/storage/src/skill-policy.ts)、[通用偏好存储](../packages/storage/src/preferences.ts)、[设置表迁移](../packages/storage/src/migrations.ts) 和 [Composer 技能菜单](../packages/web/src/features/composer/composer-context.tsx)。当前页面和共享基础件见 [设置弹窗](../packages/web/src/features/settings/settings-dialog.tsx)、[设置分组](../packages/web/src/features/settings/settings-sections.tsx)、[集成页面](../packages/web/src/features/settings/integrations/integrations-panel.tsx)、[MCP 页面](../packages/web/src/features/settings/integrations/mcp-settings.tsx)、[技能页面](../packages/web/src/features/settings/integrations/skill-settings.tsx)、[查询](../packages/web/src/features/settings/integrations/queries.ts)、[通用状态](../packages/web/src/features/settings/integrations/integration-ui.tsx)、[Tabs](../packages/ui/src/components/tabs.tsx)、[设置开关](../packages/web/src/features/settings/settings-controls.tsx)、[Dialog](../packages/ui/src/components/dialog.tsx) 和 [Menu](../packages/ui/src/components/menu.tsx)。

## 4. 概念映射

| 参考节点或内容 | Pi 处理 |
| --- | --- |
| 设置导航中的「插件」、右栏「插件」标题 | 导航项和页面标题均用「集成」，副标题用「管理技能和 MCP」。 |
| 四个分段按钮 | 保留「MCP」「技能」及其内嵌计数，顺序沿用源 DOM 的相对顺序。 |
| MCP「服务器」 | 一个服务器分组，合并列出当前上下文的有效配置。名称和控件留在行内，来源、探测状态和工具移至详情。 |
| MCP 详情「返回」、标题操作槽、字段组及右端保存位 | 保留整页详情层级。返回服务器列表，标题用服务器名称，右端操作槽展示实际启停状态，字段组展示配置摘要与探测结果，末尾操作用「重新探测」。 |
| MCP「来自插件」、MCP 应用和应用数据 | 删除对应分组。项目信任与项目配置由 Pi 上下文决定。 |
| 技能「个人」 | 使用「用户」或「项目」，仍在右侧操作簇的第一位。 |
| 技能详情的 Markdown 正文、卸载和立即试用 | 正文滚动槽展示技能元数据，底部操作行仅留真实的「关闭」。顶部继续提供启停、更多和关闭。 |
| 技能菜单「打开」「在 Finder 中显示」「复制 Markdown」 | 只保留可执行的 Pi 内部导航。列表菜单提供「查看详情」，详情菜单提供「查看技能信息」并定位正文。 |
| 插件、应用、浏览目录、添加 | 删除整段页头操作区和对应标签、列表、菜单及占位。 |

## 5. 信息架构

- 保留 `settings-sections.tsx` 中「Agent 资源」下的「集成」入口和 `aria-current="page"`。设置搜索可用「集成」「MCP」「技能」「服务器」命中。其它 Pi 设置继续使用自身分组。
- 右栏固定标题区，下面是唯一的右栏滚动区。滚动区内先放工具栏，再放活动面板。工具栏中标签组在前、搜索在后，标签、搜索和活动面板一起滚动。侧栏的导航列表独立纵向滚动。
- MCP 详情替换 MCP 活动面板内的服务器列表，保留设置壳、固定页头、标签、搜索和 MCP 选中态。技能详情从技能列表打开第二层模态 Dialog，列表状态保留在其下。技能详情菜单从 Dialog 右上角的更多按钮打开独立菜单。
- 初次进入默认 MCP。退出「集成」或关闭设置后重新进入时恢复默认标签和空搜索。一次打开期间，两个标签各保存自己的搜索词，切换后聚焦位置由触发方式决定，滚动区回到顶部。
- 计数取服务端发现并返回的全部有效资源，包含已停用项，搜索结果数与计数独立。首次加载计数暂缺，成功空列表显示 `0`。
- 会话页使用服务端解析的当前会话 `projectId` 与 `cwd`，草稿页用所选项目目录，个人上下文只显示用户资源。会话元数据尚未加载时保留加载状态。项目或会话切换后，清除旧面板的搜索、错误和详情，并重新取数。
- 未受信任项目只加载用户资源，在当前面板顶部提示「项目未受信任，仅显示用户资源」。正常有数据时，工具栏后的第一个内容节点就是相应的资源面板。提示、空态和错误使用该面板内的状态槽。

## 6. 交互契约

### 6.1 布局、搜索及标签

按附录 A 的 DOM 顺序和附录 B 的计算值落实。标题与滚动内容分别居中，二者最大宽均为 672 px（含左右各 24 px），其内侧对齐。宽布局从标题底部到工具栏依次经过标题区底内边距 8 px、滚动内容顶内边距 24 px。工具栏到资源面板是 40 px。取消页头操作后，标题文字块填满所在行，保留标题和副标题间 6 px 间距。列表无额外滚动壳。

搜索是当前标签的本地过滤。对输入去掉首尾空白，按不区分大小写的字面子串匹配单个字段。MCP 匹配名称和已探测到的工具名，技能匹配名称和描述。资源顺序沿用后端，筛选不重排，输入不发 RPC。MCP 和技能分别使用「搜索 MCP 服务器」「搜索技能」作为关联 label 与占位符。保留源容器的图标 → 隐藏 label → input 顺序。清空输入立即恢复当前列表。

源分段使用 `role="group"` 和 `aria-pressed`。Pi 使用现有 Radix Tabs 的人工激活模式，保持同一工具栏位置、按钮与计数子节点。标签组名为「集成类型」，两枚 `button[role="tab"]` 使用 `aria-selected`、`aria-controls`，活动 `tabpanel` 以 `aria-labelledby` 回指标签。非活动面板从布局、焦点顺序和可访问树退出。Left/Right 与 Home/End 移动焦点，Enter/Space 激活，点击直接激活。Tab 从标签组进入搜索，再进入当前面板，标签切换不将焦点跳到列表。

### 6.2 MCP 列表与整页详情

列表保留命名组「MCP 服务器」→ 分组标题「服务器」→ 列表包裹 → 重复行。列表平边透明，分组标题下沿与相邻行之间各有 1 px 线，末行无伪分隔线。每行左侧是可换行的服务器名称，右侧依次是 28 × 28 px 常显「设置」图标按钮、开关。停用保留原行。非控件区域不接受点击或焦点。

点击行设置按钮，在 `#mcp-server-manager` 对应的命名组中将列表分支替换为整页详情。保留原有侧栏、固定「集成」页头、滚动壳、工具栏、搜索词及标签选中态。详情本身随右栏纵向滚动，打开时聚焦「返回」并使其可见。布局依附录 A.2 和 B.2，从上至下排列。

1. 返回行左侧为「返回」按钮，含前导箭头，保留源 24 px 底内边距。激活后恢复同一上下文的 MCP 列表、搜索词和列表滚动位置，焦点回到调用的设置按钮。原行消失时聚焦 MCP 资源搜索，当前上下文已切换时聚焦当前标签。切换标签、离开集成或切换上下文会退出详情。详情期间编辑 MCP 搜索时恢复列表并应用输入，焦点留在搜索框。
2. 详情页头左侧为服务器名称，右侧保留源操作槽的相对位置，用只读「已启用」或「已停用」呈现 `enabled`。长标题可以换行。页头沿源码的换行规则在狭窄时让右侧槽换行。全局页头与详情标题各自独立。
3. 正文沿源的「说明位置 → 字段分组」顺序。正常态以只读「配置摘要」与「探测结果」两组呈现。配置摘要显示来源（用户／项目）与传输（`stdio`／`Streamable HTTP`）。探测结果显示状态和可探测的工具名，名称可换行，工具多时沿用右栏滚动。异常说明用源说明位置。在 Pi 中字段组用命名 section 和只读数据，继承源分组的间距、边界和字号。
4. 右对齐底部操作行使用「重新探测」，沿用源保存位的 28 px 工具栏按钮布局。重新读取当前上下文的 `mcp.list`，复用其对已启用且受支持服务器的探测。打开详情复用列表结果，无额外探测。请求期间保留已显示字段，阻止重复触发，按权威结果更新。已停用项在详情说明需返回列表启用，底部只渲染在当前状态下可执行的操作。卸载、编辑表单、启动命令、参数、环境变量、环境变量传递、工作目录及保存控件均不进入 Pi。

`ready` 显示「探测成功」，工具数组为空时明确为「未报告工具」。`failed` 显示「连接失败」并允许重新探测。`auth` 显示「需要认证」，提示在 Pi CLI 完成认证后重新探测。`unsupported` 显示工具暴露方式不受支持，提示使用 Pi 支持的 direct 配置。`disabled` 显示「已停用」，无可用工具。未成功获取工具清单时显示状态说明，区分探测成功的零项。启停成功后即使后续探测失败，也保留已确认的启停状态。当前资源在读取后消失或失去访问权限时，详情保留「返回」，以安全的不可用提示替换字段，并撤下该资源的操作。

### 6.3 技能列表、详情 Dialog 与更多菜单

- 列表保持单列网格。主区是「圆形图标 → 名称和一行描述」，尾簇是「用户／项目 → 更多操作 → 开关」。Pi 用列表项包裹主区原生详情按钮和独立的尾部控件，保持源的尺寸和元素顺序。名称省略，描述截断，详情提供全文。更多入口预留 28 × 28 px，按附录 B 的源节奏悬停显现，Pi 同时支持键盘聚焦和粗指针。列表更多以 Radix Menu 打开，唯一操作为「查看详情」。主区点击或 Enter/Space 直接打开详情。
- 技能详情按附录 A.3 使用共享 Dialog。面板与其定位包含块居中，基准 600 × 720 px、圆角 20 px。内部主列顺序为隐藏描述关联、顶部图标与标题／副标题、正文包裹与正文滚动层、底部操作行。独立顶部操作簇与主列同级，距顶部和末端各 20 px，顺序为技能开关、更多、关闭。标题和描述关联 `aria-labelledby`、`aria-describedby`，顶部开关与列表共享已确认的启停状态、请求中状态及错误反馈。
- 正文保留源边框画布与滚动层级。展示现有元数据中的来源、启停、模型自动调用和经过安全映射的位置，长描述必要时在正文提供全文。 `disableModelInvocation=true` 表示启用时仍可显式调用，且不会列入模型可主动使用的技能提示。详情开关调用 `skills.setEnabled`，成功同步列表与 Composer。正文有独立连续的纵向滚动路径，顶部信息、操作簇和底部操作行保持可达。底部仅在源右对齐操作位提供「关闭」。源卸载与立即试用整项剔除，正文不加载或展示技能文件的 Markdown。
- Dialog 顶部更多为共享 Radix Menu，始终可见。触发按钮持有 `aria-haspopup="menu"`、`aria-expanded` 和打开时的 `aria-controls`，菜单以 `aria-labelledby` 回指。菜单为 Dialog 外的 portal，通过组件树保留在当前模态的焦点管理内；首选 `side="bottom"`、`align="end"`，允许在可用视口重新定位。从详情入口打开时仅提供「查看技能信息」，选择后关闭菜单，将正文滚动至信息区开头并聚焦该区。列表入口用相同菜单样式，选择「查看详情」后关闭菜单并打开 Dialog。两处均为有实际行为的菜单项，删除源的外部打开、Finder 和复制动作及文案。
- SDK 安全诊断放在技能列表下方，其余有效项继续可操作。策略损坏走第 7 节读取错误流程。详情读取同一技能快照。资源不再可用时保留关闭入口，正文提示并撤下技能变更入口。

### 6.4 加载、空态、错误与键盘

| 状态 | 行为 |
| --- | --- |
| 首次加载 | 保留工具栏与结果区，结果区显示可访问的「正在读取…」，设 `aria-busy`，计数待成功后显示。 |
| 有缓存的刷新 | 同一上下文保留现有行，用 `role="status"` 告知刷新。失败后标明这是上次结果，并提供重试。需要重新核实身份或配置的行，在核实完成前不可写。 |
| 真实空列表 | MCP 提示使用 Pi 的 `mcp.json`，提供「重新探测」以重读配置。技能说明用户级和适用的项目级来源，提供「重新读取」。 |
| 搜索无结果 | 保留输入和未筛选计数，显示「没有匹配的 MCP 服务器」或「没有匹配的技能」。 |
| MCP 配置部分无效或全部不可读 | 有仍可用的记录时显示警告、保留记录。无有效记录时优先显示「配置无法读取」与重试，区别于真实空列表。解析失败、文件不可写、条目已变化均给安全的、可执行的错误原因。 |
| 页级请求失败／断线 | 首次失败显示页级错误与重试。断线禁用写操作，重连并重新初始化后重新读取当前上下文。服务端无权或已移除的项目回到相应错误或空上下文。 |
| 行级或技能详情启停 | 保留最后确认的 checked，显示「正在保存…」。同一技能的行与详情同步忙态，只锁同一资源。同键拒绝重复操作，不同资源可以各自完成。明确失败保留原 checked 并就地报告，超时或断线先重新读取再显示权威结果，允许用户重试。 |
| MCP 详情重新探测 | 用 `role="status"` 播报进行中和结果，保留返回。通信失败标记上次快照并允许重试。列表结果证实服务器不可用时按第 6.2 节降级。 |

搜索使用可访问名称和 Pi 焦点环。开关为 `button[type="button"][role="switch"]`，用固定的「启用 MCP 服务器 {名称}」或「启用技能 {名称}」与 `aria-checked` 表达状态，Enter 和 Space 均触发。等待期间用 `aria-disabled` 和事件保护维持已聚焦控件。图标为装饰，按钮以资源名区分。普通状态用礼貌播报，写入失败用 `role="alert"`，搜索时不逐行重复播报。列表焦点按设置导航 → 标签 → 资源搜索 → 活动面板 → 设置关闭按钮前进。

MCP 详情以可见标题命名该内页，进入先聚焦「返回」，随后可到页末「重新探测」。Escape 在 MCP 详情无内层菜单时与返回等价，回到列表后再按 Escape 才关闭设置。技能 Dialog 打开时把焦点置于标题，Tab 顺序按正文可滚动区、底部关闭、顶部开关、更多、关闭环绕。顶部关闭、底部关闭和 Escape 都关闭技能 Dialog 并归还给原列表区域的触发器；原行消失时回到技能搜索或活动标签。键盘以 Enter/Space 打开菜单，用方向键、Home/End 到达菜单项，再用 Enter/Space 激活。Escape 先收起菜单，将焦点还给菜单触发器；依次再按才关闭技能详情和设置。主设置弹窗关闭后归还入口焦点。

### 6.5 响应式、主题与动效

- 工具栏用源 `flex-wrap items-center justify-between gap-3` 做内在换行，搜索宽 224 px 且可随可用宽度收缩，换行后在第二行起始处。无固定 720 px 切换点。源分段允许内部横向滚动，焦点移入时保持对应标签可见。
- MCP 列表行在视口小于 40 rem 时按源规则改为纵向，右侧操作簇占满、末端对齐、必要时内部换行。技能保持单列。极窄时若图标、文字和尾部控件无法共存，技能尾部可换到行内第二行末端，沿用内容簇间 12 px、尾部控件间 8 px，保证内容与操作可达。此为 Pi 窄屏适配。
- 保持设置壳的源宽高、固定顶栏及滚动边界。MCP 详情与列表同宽；小宽度时返回、标题与顶部状态、内容和底部操作仍按原顺序可达。技能 Dialog 使用生效的 `max-width:100%`、`max-height:100%` 约束到弹层包含块。实测 400 × 500 视口时面板为 400 × 500。长副标题在窄窗或高倍缩放下可在头部收束，全文保留在正文，优先让关闭与内滚动一直可用。工具名、文件显示位置和长名称允许换行。
- 菜单尺寸按 B.4，视口变化时由 Radix 重新计算锚点及可用宽高。键盘、触摸和 200% 缩放下菜单在 Dialog 上方可见，正文与页面均无意外横向滚动。
- 主题颜色以附录 B 的来源作语义映射，使用 Pi 主题变量及 Pi 图标，保留表内几何与排版数值。浅色、深色、键盘焦点都要能区分表面、文字、边界和禁用。普通态开关轨道与滑块用 150 ms `cubic-bezier(0, 0, 0.2, 1)`，技能更多操作外层淡入用 150 ms `cubic-bezier(0.4, 0, 0.2, 1)`。开关状态改变不产生位移以外的动效。
- 选中标签、搜索、MCP 设置及返回按钮、技能行底色和菜单项高亮按实测即时呈现。展开态的详情壳和菜单表面均为 0 ms、无 CSS animation；Pi 不增加新的入场节奏。Pi 对 `prefers-reduced-motion: reduce` 或应用减少动态效果设置关闭区域内非必要位移、透明度过渡和加载动画，立即呈现最终颜色与位置。源开关和更多触发器在减少动态效果模拟下仍有过渡，Pi 对其作无障碍适配。

## 7. 数据与持久化

### 7.1 上下文和服务端权威

业务通过 WebSocket JSON-RPC 2.0。复用 `mcp.list`、`mcp.setEnabled`、`skills.list`、`skills.setEnabled` 及共享 schema。设置页面和 Composer 缓存键至少区分连接、项目及适用的会话。现有 MCP handler 只取项目目录，技能 handler 则可按会话解析。会话的 `cwd` 可以与项目路径不同，例如变更会话项目归属后。实现时应使 MCP 读取、保存、探测与该会话运行时共享上下文，可扩展 MCP 方法接收已有的 `threadId`，保留仅传 `projectId` 的调用方行为。写入总是用原请求上下文，过期响应只归入原缓存，当前页面只接受当前上下文的结果。

服务端根据项目、会话与 Pi 可信决定解析目录和资源。会话项目变更、条目移除、同名资源解析到不同来源或可信状态改变时，写入按冲突处理，刷新后由用户重新选择。现有参数只有 `name`，需校验写入目标仍为列表中看到的作用域与有效来源，可由后端签发不含路径的标识。响应成功表示配置或事务已经提交。刷新受影响的同资源缓存、计数和 Composer，按其它作用域的依赖关系重新读取。禁止以列表级快照回滚覆盖另一行已确认的操作。

### 7.2 MCP 配置

`getAgentDir()/mcp.json` 是用户配置。SDK 默认目录为 `~/.pi/agent`，支持 `PI_CODING_AGENT_DIR`。可信项目可有 `<cwd>/.pi/mcp.json`。SDK 先读用户配置，再由同名项目定义覆盖，或用项目中的部分字段覆盖用户定义。沿用现有写回规则 `entry.override ?? entry.source`。用户定义由用户配置写回，项目定义及已有项目覆盖写到相应项目文件。在项目内操作纯用户项会影响其它上下文的该用户项，详情应注明用户作用域。操作只改有效资源的 `enabled`，保留其它键；现有完整条目重启用时 SDK 可移除默认 `enabled: true`，覆盖条目保留显式值。整页详情和返回只改变前端视图，重新探测只触发 `mcp.list`，不会写配置。

同一配置文件的写入串行化，提交前重新校验源记录及文件可读写。失败保持既有配置或重新读取确认结果，禁止把解析失败文件当作空配置覆盖。SDK 当前写回是文件读改写，不能假定它提供跨进程事务。后端应检测读取后发生的外部配置变更，并把冲突转为安全提示。启停只影响以后建立的会话运行时，进行中的运行继续使用启动时的工具快照。下个 `full` 运行重新读取 MCP 配置，停用服务器的工具从新运行集合中消失。 `view`、`edit` 沿用现有工具范围。

### 7.3 技能策略

沿用 SQLite `settings` 表的 `skill_disable_policy`，由技能资源方法读写，与 `settings.get/update` 管理的 `workspace_preferences` 分开。值由用户级禁用名称集合 `user` 和按项目 ID 分开的集合 `projects` 组成。用户级策略对所有上下文的同一用户技能生效，项目级策略仅作用于对应项目 ID。不存在策略记录时视为无 Pi Desktop 停用项。启用移除集合中的名称，停用添加名称，事务内读改写，失败回滚。当前实现对损坏 JSON 返回空策略。目标行为是保留原记录并报告可恢复的读取错误，阻断对损坏记录的增量写入及依赖该策略的技能加载，避免错误地恢复已停用技能。Pi CLI 配置与 `SKILL.md` 不由此操作改写。

Pi 设置读取 SDK 发现结果并附加启停状态。发现来源包括 SDK 管理的 agent 目录、`~/.agents/skills`、可信项目的 `.pi/skills`、受信任的项目 `.agents/skills` 和 Pi 设置配置的资源路径，以 SDK 实际解析为准。移除或重命名资源后，下次读取按 SDK 结果更新。当前策略按名称持久化，重命名产生新键，原键仍约束以后再次出现的同名同作用域资源。

停用技能继续显示在设置，但新运行的资源加载器、官方技能提示和 Composer 技能选择器都排除它。手工输入 `/skill:<名称>` 以及重发同一指令时，由服务端在接受该轮前拒绝，提示在设置中启用。重新启用后下一新运行和 Composer 立即按重新读取的状态使用。已启动的一轮、历史消息和历史工具结果保留原状。列表读写测试应覆盖项目可信、同名冲突、两行并发保存、重新打开、断线后确认提交结果，以及按用户级和两个不同项目执行的状态隔离。

## 8. 安全与隐私

- 服务端只对已完成握手与授权的客户端返回结果，项目资源遵循 Pi 信任决定。页面不提供修改信任的入口。未受信任目录中的项目 MCP 命令或连接地址不得被探测，项目技能不得被列出、加载或写入策略。
- MCP 输出只包含合理的摘要和工具名。请求参数、列表、详情、错误和前端日志不传输密钥、认证头、URL 参数、环境变量值、服务器命令行或原始探测异常。对协议错误做安全文字映射。
- 技能描述、MCP 工具名和诊断按纯文本呈现。技能位置仅在详情展示，使用项目相对路径或用户目录缩写，其他绝对路径不出现在列表、日志和通用错误中。现有列表 `filePath` 和诊断字符串须审核并最小化，Composer 不依赖位置字段。技能详情不读取、返回或复制 `SKILL.md` 正文。
- 验收记录仅使用可公开的测试资源。附录重复行的名称、描述、路径和账号数据以字段占位表示。

## 9. 非目标

本阶段剔除插件、应用及其市场和目录，浏览目录、添加，MCP App、嵌入内容与应用数据管理、OAuth 或其它登录向导。暂缓语音输入、语音对话和插件接入。

MCP 整页详情用于查看当前配置摘要与探测结果。启停走既有列表开关。移除源卸载、编辑和保存，以及启动命令、参数、环境变量、环境变量传递和工作目录的表单及文案。技能只管理发现、启停与只读详情。移除源卸载、立即试用、打开外部文件、在 Finder 中显示、复制 Markdown。删除对应的空槽、禁用占位和提示文案。新建、安装、导入、编辑、删除和新增传输方式均超出范围。

## 10. 验收标准

1. 对六份裁剪副本与 Pi DOM 核对附录 A/C。设置只有一个「集成」入口，固定页头、滚动壳、双标签、搜索、资源行、开关及返回均存在。应用、市场、目录、MCP App、被剔除的表单与菜单项无可见节点、禁用占位或焦点入口。
2. 在 1523 × 838、DPR 1 核对列表的基准样式和间距。在 1470 × 838 CSS px、DPR 2 核对 MCP 工具栏、返回行、详情标题、字段组和页末操作的位置，验证技能 Dialog 600 × 720、20 px 圆角、顶部三个控件、独立正文滚动与底部关闭。以附录 B 的生效 CSS 为准，随实际名称变化的宽度和文本包裹允许像素舍入。
3. 用真实 MCP 配置从列表设置按钮进入当前行详情。确认工具栏与固定页头仍在，进入后「返回」获焦。滚动长工具列表，确认只有右栏滚动。返回恢复搜索、滚动位置和原行焦点；再次进入后切换标签或直接编辑资源搜索，验证各自恢复规则。资源在探测中移除时检查不可用提示、退路和焦点降级。
4. 在同名覆盖、纯用户项、未受信任项目及会话 `cwd` 与项目记录目录不同的场景核对 MCP 的字段、探测、写入目标和下一轮 `full` 工具。分别以 `ready` 零工具、`failed`、`auth`、`unsupported`、`disabled` 校验详情状态。重新探测只发真实列表请求，失败允许重试。启停写入成功后遇到探测失败时，已确认的启停状态保持。
5. 用真实技能从行主区和行菜单打开详情，在两个项目和个人上下文核对元数据。切换 Dialog 开关，验证 SQLite 策略、列表和 Composer 同步，停用仍出现在设置。核对下一轮提示、显式调用和重发，再重新启用确认恢复；覆盖无策略、损坏策略、未受信任项目及技能已被移除场景。
6. 在技能 Dialog 右上角打开菜单，确认独立 Radix portal、垂直菜单语义、打开态关联、触发器右对齐、120 px 最小宽、4 px padding、16 px 圆角以及 13 / 18.57 px 的菜单项。唯一详情菜单项聚焦并定位真实正文；唯一列表菜单项打开详情。键盘方向键与 Escape 正常，Escape 按菜单 → 技能详情 → 设置顺序关闭。顶部与底部关闭按钮均归还焦点到对应列表入口。MCP 的 Escape 和可见返回按钮归还焦点到对应服务器设置按钮。
7. 验收工具栏计数、两套搜索、首次加载、实际空列表、搜索空、部分配置无效、页级错误、刷新失败及行级提交失败。并发两项保存且其中一项失败时，另一项成功保留。验证断网、重连后重新确认、服务器重启、Web 刷新及上下文切换，迟到响应不得覆盖当前界面。检查 MCP 和技能响应及诊断均无越权或敏感字段。
8. 测试浅色、深色、减少动态效果、触摸、键盘、LTR/RTL、正常缩放与 200% 缩放。在 1470 × 838、640 × 640、400 × 500、360 × 400 及列表断点附近检查换行、Dialog 限高、正文滚动、菜单碰撞换边及焦点可见性，确认无意外横向滚动。屏幕阅读器能区分设置 Dialog、技能 Dialog、菜单、返回、开关及探测状态。
9. 后续实现验收运行受影响工作区的类型检查、服务端测试（含 `features.test.mjs` 资源链路）和 Web 构建。打开 `pnpm run dev` 输出的本地地址，用真实本地 MCP 与技能完成浏览器冒烟，记录实际覆盖与未验证项。本文交付验证静态证据和文档。

## 附录 A　源 DOM 结构树

### A.1 三份收起态列表及共享设置壳

以下树从 `[role="dialog"].settings-dialog` 开始。SVG 绘制节点缩为叶子，生成 ID 写为符号，重复分支使用乘数。行内文本以字段名代替。括号中的标识供附录 B/C 引用。三个导出的共享祖先是 `body > div.contents > div.fixed.contain-layout > div.isolate`，遮罩为 dialog 的前一兄弟。

```text
D  div.settings-dialog[role=dialog][aria-modal=true][tabindex=-1][data-state=open][aria-labelledby=D-title]
├─ h2.sr-only#D-title 设置
├─ div.flex.h-full.min-h-0.min-w-0
│  ├─ N  div.sidebar.settings-dialog-sidebar
│  │  └─ nav.sidebar-navigation[aria-label=设置]
│  │     └─ div.flex.min-h-0.flex-1.flex-col
│  │        ├─ div.header-LjJHnp
│  │        │  ├─ div[@container/navigation-header] > h1 设置
│  │        │  └─ div.flex.items-center.gap-2 > div.no-drag.rounded-full
│  │        │     ├─ span > span[aria-hidden=true] ×2 > svg
│  │        │     ├─ label.sr-only[for=settings-search] 搜索设置
│  │        │     └─ input#settings-search[type=text][role=searchbox][placeholder=搜索]
│  │        └─ div.settings-dialog-nav-list.overflow-y-auto
│  │           └─ div.group/nav-section ×6
│  │              ├─ div.group/nav-section-title > div 分组名
│  │              └─ div.group/nav-list > button[type=button][aria-label][data-state=closed] ×N
│  │                 └─ div > span 图标槽 + span.text-fade-truncate 导航名
│  └─ P  div.relative.isolate.flex.flex-1.flex-col[data-settings-panel=true]
│     └─ div.settings-dialog-content.flex.h-full.min-h-0.flex-col
│        ├─ H  div.settings-dialog-panel-header.mx-auto.w-full.px-panel.max-w-2xl
│        │  └─ header.flex.flex-col.gap-4
│        │     └─ div.flex.flex-wrap.items-start.justify-between.gap-4
│        │        ├─ div.flex.flex-1.basis-64.flex-col.gap-1.5
│        │        │  ├─ h1.heading-lg 插件
│        │        │  └─ div.text-base.text-secondary.text-balance 副标题
│        │        └─ div.flex.max-w-full.shrink-0 > div.flex.items-center.gap-2
│        │           ├─ div#browse-plugin-directory[role=group][tabindex=-1][aria-label=浏览目录]
│        │           │  └─ button[type=button] 浏览目录
│        │           └─ button[type=button][aria-label=添加][aria-haspopup=menu][aria-expanded=false][aria-busy=false][data-state=closed]
│        │              ├─ span 添加
│        │              ├─ span[aria-hidden=true] > svg
│        │              └─ span[aria-hidden=true] > svg
│        └─ S  div.flex-1.scrollbar-stable.overflow-y-auto
│           └─ div.group/settings.mx-auto.flex.w-full.flex-col.max-w-2xl.px-panel.pb-panel.pt-panel
│              └─ div.flex.flex-col[gap=var(--settings-section-gap,40px)]
│                 └─ div.flex.h-full.min-h-0.flex-col
│                    └─ div.flex.min-h-0.flex-1.flex-col.text-base.select-none
│                       └─ div.flex-1.overflow-hidden
│                          └─ div.flex.h-full.w-full.flex-1.flex-col.gap-0[@container/skills-grid]
│                             └─ div.flex.min-h-0.flex-col
│                                └─ div.group/settings.mx-auto.flex.w-full.flex-col
│                                   └─ div.flex.flex-col[gap=var(--settings-section-gap,40px)]
│                                      ├─ T  div.flex.flex-wrap.items-center.justify-between.gap-3
│                                      │  ├─ div.inline-flex.hide-scrollbar.overflow-x-auto.overflow-y-hidden.gap-0.5[role=group][aria-label=管理扩展程序]
│                                      │  │  ├─ button.button-toolbar[type=button][aria-pressed] 插件 > span 8
│                                      │  │  ├─ button.button-toolbar[type=button][aria-pressed=false] 应用 > span 16
│                                      │  │  ├─ button.button-toolbar[type=button][aria-pressed] MCP > span 1
│                                      │  │  └─ button.button-toolbar[type=button][aria-pressed] 技能 > span 11
│                                      │  └─ Q  div.w-56.min-w-0 > div.h-page-search
│                                      │     ├─ span > svg.icon-sm
│                                      │     ├─ label.sr-only[for=plugins-page-manage-search]
│                                      │     └─ input#plugins-page-manage-search[type=text][placeholder][value=""]
│                                      └─ R  div.flex.min-h-0.flex-1.flex-col > 当前导出分支
└─ X  button[type=button].absolute.top-4.right-4
   ├─ svg.icon-xs[aria-hidden=true]
   └─ span.sr-only 关闭对话框
```

N 中分组依次是 Profile（1）、Account（4）、App（8）、Data & Privacy（4）、「集成」（7）、「编码」（6）。源「插件」按钮位于「集成」下第一个，带 `aria-current="page"`。R 随导出变化，工具栏内部始终只有一套搜索控件。插件、MCP、技能三个快照中分别只有对应的按钮 `aria-pressed="true"`。搜索在三份中分别为「搜索插件」「搜索 MCP 服务器」「搜索技能」，源资源输入无显式 `role`，侧栏设置搜索有 `role="searchbox"`。

```text
R/mcp
└─ div.flex.min-h-0.flex-1.flex-col
   └─ M  div#mcp-server-manager[role=group][tabindex=-1][aria-label="MCP 服务器"]
      └─ div.flex.flex-col[gap=var(--padding-panel)]
         ├─ section 服务器
         │  ├─ div.min-h-toolbar.pb-1.5 > div.flex.flex-col.gap-0.5 > div.font-medium 分组名
         │  └─ div.flex.flex-col.gap-1.5
         │     └─ L  div.flex.flex-col[style=background-color:var(--settings-surface-background,...)]
         │        └─ MR  div[@container/settings-row] ×服务器
         │           ├─ div.flex.min-w-0.flex-1.gap-3
         │           │  └─ div.flex.flex-1.flex-col.gap-0.5.text-sm
         │           │     └─ div.min-w-0.break-words.font-medium
         │           │        └─ span.flex.min-w-0.flex-col.gap-0.5.text-sm
         │           │           └─ span.flex.flex-wrap.items-end.gap-1 > span.font-medium 名称
         │           └─ div.flex.max-w-full.items-center.justify-end.shrink-0
         │              └─ div.flex.items-center.gap-2
         │                 ├─ button.button-toolbar[type=button][aria-label=设置][data-state=closed] > svg
         │                 └─ W  button[type=button][role=switch][aria-label=启用][aria-checked=true][data-state=checked]
         │                    └─ span[aria-hidden=true][data-state=checked] 轨道
         │                       └─ span[data-state=checked] 滑块
         ├─ section 来自插件 > 同型分组标题 + 列表 > 名称行（源为一项，无尾部控件）
         └─ section MCP 应用 > 同型分组标题 + 列表 > 应用数据说明行与清除按钮

R/skills
├─ G  div.grid.grid-cols-1.gap-2
│  └─ SR  div.group[role=button][tabindex=0] ×11
│     └─ div.flex.gap-3.items-center
│        ├─ span.shrink-0 > span.h-10.w-10.rounded-full.border > svg.icon-sm
│        └─ div.flex.min-w-0.flex-1.items-center.gap-3
│           ├─ div.flex.min-w-0.flex-1.flex-col.gap-0.5
│           │  ├─ div.flex.min-w-0.items-center.gap-2
│           │  │  └─ div.flex.min-w-0.items-center.gap-2 > div.truncate.font-medium[id] 名称
│           │  └─ div.text-sm.leading-relaxed.line-clamp-1.text-secondary 描述
│           └─ div.flex.shrink-0.items-center
│              └─ div.flex.items-center.gap-2
│                 ├─ div.text-sm.text-secondary 来源（个人）
│                 ├─ SM  div.invisible.opacity-0.transition-opacity.group-hover:visible.group-hover:opacity-100
│                 │  └─ button.Button-BZrLNX[type=button][id][aria-label=更多操作][aria-haspopup=menu][aria-expanded=false][data-state=closed]
│                 │     └─ span.ButtonInner-Ku4XvS > svg[aria-hidden=true]
│                 └─ W  button[type=button][role=switch][aria-label=禁用技能][aria-checked=true][data-state=closed]
│                    └─ span[aria-hidden=true][data-state=checked] 轨道
│                       └─ span[data-state=checked] 滑块
└─ div.flex.min-h-0.flex-1.flex-col[hidden]
   └─ div.flex.min-h-0.flex-1.flex-col > 同一套 MCP 分组（无 #mcp-server-manager 与命名组属性）

R/plugins
├─ div.flex.flex-col（同类设置列表容器）
│  └─ div.group.grid ×8
│     ├─ a > 主信息 div（图标、名称、单行描述） + 尾部图标 div
│     └─ div > button[type=button][role=switch][aria-checked=true][aria-label=切换插件启用状态]
│        └─ span[aria-hidden=true] > span
└─ div.flex.min-h-0.flex-1.flex-col[hidden]
   └─ div.flex.min-h-0.flex-1.flex-col > 同一套 MCP 分组（无 #mcp-server-manager 与命名组属性）
```

源 `mcp` 导出的「服务器」组仅一行。分隔线用同型第二行在临时副本复测。源技能列表行的外层开关 `data-state="closed"` 属于收起的触发状态，`aria-checked` 和内两层的 `data-state` 才表明开启状态。Pi 的语义修正及应用层新增节点见附录 C。

### A.2 `mcp-detail`　设置内整页详情

导出中唯一 `role="dialog"` 为 D。下列树展开 D 中变化的右栏，左栏、固定页头和关闭按钮沿用 A.1。T 仍为 MCP 选中态，Q 仍为「搜索 MCP 服务器」。详情替换 M 的子节点，实际滚动祖先为 S。详情没有独立 portal、`role="dialog"` 或第二个滚动壳。

```text
D > 左右布局 > P[data-settings-panel=true] > div.settings-dialog-content
├─ H 固定页头（同 A.1）
└─ S div.flex-1.scrollbar-stable.overflow-y-auto
   └─ A.1 居中正文与 section stack
      ├─ T 标签组及 Q 搜索（MCP 按钮 aria-pressed=true）
      └─ R div.flex.min-h-0.flex-1.flex-col
         └─ div.flex.min-h-0.flex-1.flex-col
            └─ M div#mcp-server-manager.flex.min-h-0.flex-1.flex-col
                 [data-settings-search-entry=mcp-server-manager][role=group][tabindex=-1][aria-label="MCP 服务器"]
               └─ MD div.flex.min-h-0.flex-col
                  ├─ MB div.flex.items-center.pb-panel
                  │  └─ button.button-toolbar.rounded-button-toolbar.text-sm.leading-[18px][type=button]
                  │     ├─ svg[aria-hidden=false][width=16][height=16]
                  │     └─ 文本 返回
                  └─ div.group/settings.mx-auto.flex.w-full.flex-col[data-density=default]
                     ├─ MH div
                     │  └─ header.flex.flex-col.gap-4.px-[var(--detail-page-inline-inset,0px)]
                     │     └─ div.flex.min-w-0.items-start.justify-between.gap-4.flex-wrap
                     │        ├─ div.flex.min-w-0.flex-1.basis-64.flex-col.gap-1.5
                     │        │  └─ h1.min-w-0.break-words.text-default.heading-base.electron:heading-lg 更新{名称}
                     │        └─ div.flex.max-w-full.shrink-0.items-center.gap-2
                     │           └─ button.button-toolbar.rounded-button-toolbar.bg-danger-soft-alpha[type=button]
                     │              ├─ svg[aria-hidden=false][width=16][height=16]
                     │              └─ 文本 卸载
                     └─ MF div.flex.flex-col[gap=var(--settings-section-gap,40px)]
                        └─ fieldset.relative
                           └─ section.flex.flex-col
                              └─ div.flex.flex-col.gap-1.5
                                 ├─ p.text-sm.text-secondary 切换服务器类型的说明
                                 ├─ div.flex.flex-col（同 L 的边框、背景和分隔覆盖）
                                 │  ├─ div.flex.flex-col.gap-2.rounded-lg.bg-primary-soft.px-3.py-2
                                 │  │  ├─ p.text-base.font-medium.text-default 启动命令
                                 │  │  └─ input.w-full.h-9.rounded-md.bg-primary-soft.px-2.5.text-sm[placeholder]
                                 │  ├─ div.flex.flex-col.gap-3.rounded-lg.bg-primary-soft.px-3.py-2
                                 │  │  ├─ p.text-base.font-medium.text-default 参数
                                 │  │  ├─ div.flex.flex-col.gap-2
                                 │  │  │  └─ div.flex.items-center.gap-2 ×1
                                 │  │  │     ├─ input.w-full.h-9.rounded-md[placeholder]
                                 │  │  │     └─ button[type=button][aria-label=移除条目][disabled] > 图标槽 ×2
                                 │  │  └─ button.button-toolbar.rounded-md[type=button] 添加参数 > 图标槽 ×2
                                 │  ├─ div.flex.flex-col.gap-3.rounded-lg.bg-primary-soft.px-3.py-2
                                 │  │  ├─ p.text-base.font-medium.text-default 环境变量
                                 │  │  ├─ div.flex.flex-col.gap-2
                                 │  │  │  └─ div.grid.grid-cols-[1fr_1fr_auto].items-center.gap-2 ×16
                                 │  │  │     ├─ input.w-full.h-9.rounded-md[placeholder=键]
                                 │  │  │     ├─ input.w-full.h-9.rounded-md[placeholder=值]
                                 │  │  │     └─ button[type=button][aria-label=移除条目] > 图标槽 ×2
                                 │  │  └─ button.button-toolbar.rounded-md[type=button] 添加环境变量 > 图标槽 ×2
                                 │  ├─ div.flex.flex-col.gap-3.rounded-lg.bg-primary-soft.px-3.py-2
                                 │  │  ├─ p.text-base.font-medium.text-default 环境变量传递
                                 │  │  ├─ div.flex.flex-col.gap-2
                                 │  │  │  └─ div.flex.items-center.gap-2 ×3
                                 │  │  │     ├─ input.w-full.h-9.rounded-md[placeholder]
                                 │  │  │     └─ button[type=button][aria-label=移除条目] > 图标槽 ×2
                                 │  │  └─ button.button-toolbar.rounded-md[type=button] 添加变量 > 图标槽 ×2
                                 │  └─ div.flex.flex-col.gap-2.rounded-lg.bg-primary-soft.px-3.py-2
                                 │     ├─ p.text-base.font-medium.text-default 工作目录
                                 │     └─ input.w-full.h-9.rounded-md[placeholder]
                                 └─ MA div.flex.justify-end
                                    └─ button.button-toolbar.rounded-button-toolbar.bg-primary-solid[type=button][disabled] 保存
```

源字段组的两种「图标槽」是 `span.CompactSource-d7ZD01 > svg` 和 `span.LeadingSource-d79mNZ > svg`。`fieldset` 没有 `legend`，`section` 没有显式 ARIA role。这里只记录脱敏导出可见的字段和控件，Pi 映射见附录 C。

### A.3 `skill-detail`　独立技能 Dialog

导出保留前景技能 Dialog。它带自己的 `aria-modal`、标题和描述 ID，且不在 D 的 R 分支中。顶部操作簇是主内容列的后置兄弟，以绝对定位对齐首行图标。

```text
SD div.dialog.fixed.text-default.ring-[0.5px].ring-border.shadow-lg
     .bg-surface-elevated-secondary/90.backdrop-blur-xl.rounded-3xl
     .max-w-[92vw].overflow-hidden.w-[600px].h-[720px].max-w-full.max-h-full
     [id=SD-id][role=dialog][aria-modal=true][tabindex=-1][data-state=open]
     [aria-labelledby=SD-title][aria-describedby=SD-desc][style=pointer-events:auto]
├─ SB div.flex.flex-col.text-base.leading-normal.tracking-normal.gap-0.body-ADRAW0.h-full.min-h-0
│  ├─ p.sr-only#SD-desc 技能描述关联文本（已脱敏）
│  ├─ SH div.flex.w-full.flex-col.section-zmz5Xf
│  │  └─ div.flex.flex-col.items-start.gap-3
│  │     ├─ span.relative.flex.shrink-0.items-center.justify-center[含 h-auto w-auto border-0 !p-0]
│  │     │  └─ span.flex.h-10.w-10.shrink-0.items-center.justify-center.border.border-default.text-secondary.rounded-full
│  │     │     └─ span.flex.h-10.w-10.shrink-0.items-center.justify-center.rounded-full.border.border-default.text-secondary
│  │     │        └─ svg.icon-sm[width=20][height=20]
│  │     └─ div.flex.min-w-0.flex-1.flex-col.gap-1.self-stretch
│  │        ├─ div.heading-dialog.min-w-0.font-semibold.text-default
│  │        │  └─ div#SD-title[role=heading][aria-level=2][aria-label={名称}]
│  │        └─ div.text-secondary.text-base.leading-normal.tracking-normal.text-lg 副标题
│  ├─ SC div.flex.w-full.flex-col.section-zmz5Xf.min-h-0.flex-1
│  │  └─ div.overflow-y-auto.h-full
│  │     └─ div.flex.h-full.min-h-0.flex-col.pt-4
│  │        └─ div.flex.min-h-0.flex-1.flex-col.overflow-hidden.rounded-xl.border.border-border/70.bg-surface-secondary/40
│  │           └─ div.h-full.min-h-0.overflow-y-auto.p-4
│  │              └─ div.MarkdownRoot-rZKhxa.text-sm[dir=auto][data-markdown-text-style=small]
│  │                   [data-selected-text-overlay-target={生成ID}][style=--markdown-link-color:currentColor]
│  │                 └─ p 脱敏正文占位
│  └─ SF div.flex.w-full.flex-wrap.items-center.justify-end.gap-3.footer-laIpwZ
│     ├─ button.button-toolbar.rounded-full.bg-danger-soft-alpha.me-auto[type=button] 卸载
│     └─ button.button-toolbar.rounded-full.bg-primary-solid[type=button]
│        ├─ svg[aria-hidden=false][width=16][height=16]
│        └─ 文本 立即试用
└─ SA div.absolute.flex.items-center.no-drag.top-5.right-5.gap-1
   ├─ div.flex.items-center.gap-2
   │  ├─ div.flex.items-center[data-state=closed]
   │  │  └─ button.h-token-button-composer[type=button][role=switch][aria-label=禁用技能][aria-checked=true][data-state=checked]
   │  │     └─ span.h-5.w-8[aria-hidden=true][data-state=checked] 轨道
   │  │        └─ span.h-4.w-4[data-state=checked] 滑块
   │  └─ ST button.Button-BZrLNX.outline-hidden.cursor-interaction[type=button][id=ST-id]
   │       [data-color=secondary][data-variant=ghost][data-pill][data-uniform][data-size=md][data-icon-size=sm]
   │       [aria-label=更多操作][aria-haspopup=menu][aria-expanded=false][data-state=closed]
   │     └─ span.ButtonInner-Ku4XvS > svg.Icon-X4VkKC[aria-hidden=true][focusable=false]
   └─ button.rounded.p-1[type=button]
      ├─ svg.icon-xs[aria-hidden=true][width=21][height=21]
      └─ span.sr-only 关闭按钮的隐藏文本（已脱敏）
```

A.3 的图标外层同时有 `h-9 w-9 h-auto w-auto rounded-xl rounded-none` 等 class，以 B.3 的实测为准。源顶栏开关按钮高 28 px，轨道仍为 32 × 20 px。Pi 关闭按钮的隐藏文本用「关闭技能详情」，正文按 6.3 展示真实元数据。

### A.4 `skill-menu`　技能 Dialog 顶部菜单

SD 结构保持 A.3。ST 改为 `[aria-expanded=true][aria-controls=SME-id][data-state=open][data-radix-popper-side=bottom][data-radix-popper-align=end]`。菜单内容和 SD 通过共同的 portal 挂载祖先相邻，Radix 内容树如下。

```text
body > div.contents
├─ div.fixed.contain-layout > div.isolate > SD（含 ST#ST-id）
└─ SW div[data-radix-popper-content-wrapper][dir=ltr]
   │  style="position:fixed; left:0; top:0; transform:translate(863.5px,111px); min-width:max-content; z-index:50; …"
   └─ SME div#SME-id.no-drag.z-50.m-px.flex.select-none.flex-col.overflow-y-auto
          .bg-surface-elevated-secondary/90.text-default.rounded-2xl.min-w-[120px]
          .ring-(--color-border-overlay).ring-(length:--dropdown-overlay-ring-width)
          .shadow-(--shadow-dropdown-overlay).backdrop-blur-sm.p-[var(--app-menu-gutter,var(--spacing))]
          [role=menu][aria-labelledby=ST-id][aria-orientation=vertical][tabindex=-1][dir=ltr]
          [data-radix-menu-content][data-state=open][data-side=bottom][data-align=end][data-orientation=vertical]
      └─ SI div.no-drag.itemBase-Uk8vyp.rounded-xl.text-default.group.itemInteractive-A3p9wI.flex.flex-col
             [role=menuitem][tabindex=-1][data-orientation=vertical][data-radix-collection-item] ×3
         └─ div.flex.w-full.min-w-0.items-center[data-menu-row-content=true]
            └─ span.flex-1.min-w-0.truncate 文本
```

SI 的三个文本顺序为「打开」「在 Finder 中显示」「复制 Markdown」，没有图标、分隔线及子菜单。内层行还声明 `gap-[var(--spacing-menu-item-content,calc(var(--spacing)*1.5))]`。源坐标随视口和锚点变化，实测及内联约束见 B.4。技能列表静态导出只记录其收起的更多按钮，Pi 使用同一 Menu 规格复用菜单样式。

## 附录 B　关键样式与 selector 索引

### B.1 设置壳与收起态列表

表中行号为原始测量记录。尺寸为 CSS px。布局测量用 border box，颜色示例使用源语义变量，主题色值由 Pi 解析。源 `--spacing=.25rem`，根字号为 16 px。未另列的源节点 margin 为 0，居中容器只在 inline 方向使用自动 margin。源 UI 的计算字体栈为 `-apple-system, "system-ui", "Segoe UI", sans-serif`，Pi 使用自身系统 UI 字体栈并保留表内字阶、行高和实际字重。

| 节点 | 选择器、属性来源 | 基准计算值或约束 |
| --- | --- | --- |
| D 设置弹窗 | `.settings-dialog` 15944，定位类 `.fixed`、`.top-1/2`、`.left-1/2`、两轴 `-translate-*-1/2`，`.shadow-2xl` 6772 | 固定居中，宽 `min(92vw / zoom,1200px)`、高 `min(85dvh / zoom,784px)`，基准 1200 × 712.297，裁切溢出。圆角 20，border 0，outline .5 solid，非透明阴影 `0 16px 32px -8px`，源阴影 alpha .19。表面为 `--color-surface`，边界为 `--color-border`，文字为 `--color-text`。 |
| 外部遮罩、X 关闭 | `.settings-dialog-backdrop` 15943，`.top-4`、`.right-4`、`.p-1`、`.rounded`、`.icon-xs` 336 | 遮罩固定全幅，`blur(3px)`，源色为黑色约 18% alpha，映射 Pi 遮罩。关闭离顶部和末端各 16，按钮 24 × 24，padding 4，圆角 4，图标计算为 16 × 16，默认透明，文字约 80% 前景，悬停次级交互底色。 |
| N 左栏 | `.settings-dialog-sidebar` 15945，`--spacing-token-sidebar` 48，`.pt-3` 5769 | 宽 `min(33.333%, var(--spacing-token-sidebar))`，基准 275，顶部 padding 12，末端 border .5 solid，背景 `--color-token-bg-fog`，侧栏壳裁切。 |
| N 导航固定头、导航滚动 | `.header-LjJHnp` 及 DOM `px-row-x`、`gap-(--sidebar-navigation-header-gap)`，`.settings-dialog-nav-list` 15947 | 导航头 padding `0 8px 8px`、gap 8。标题 18 / 24、600，左起 16。设置搜索高 40、水平 padding 12、gap 8、1 px 描边、全圆角，文本 13 / 18、430。滚动列表 padding `8px 8px 12px`，分组 gap 16，状态独立于右栏。 |
| N 选中导航按钮 | `.sidebar-item` 3619、`.bg-secondary-ghost-hover`、`.text-emphasis` 6516、样式类 `.focus-visible\:outline-2` | 基准宽 258.5、高 30，padding 5 × 8，间距 8，圆角 10，文字 13 / 18.5714、400。当前项用强调前景与次级交互背景，焦点 2 px 内侧描边。 |
| P 内容壳、H 标题外壳 | `.settings-dialog-content` 15948，`.settings-dialog-panel-header` 15949，`.max-w-2xl` 2602、`.px-panel` 5581 | 内容壳 flex column 且 `overflow:hidden`。H 居中 100% 宽、`max-width:42rem`（672）；padding 上 40、左右 24、下 8。基准可用栏宽 925，H 水平 margin 各 126.5，标题内宽 624。 |
| H 标题和副标题 | `.settings-dialog-panel-header h1` 15950、`.text-base` 5955、`.gap-1.5` 3465，HTML 内联 `--text-heading-app`、`--text-base` | H 共高 110。标题 28 / 35、400、`--color-text`；副标题 14 / 21、430、`--color-text-secondary`；文字间距 6。header 与包住标题区的行各声明 gap 16，移除操作分支后无第二项。header inline padding 使用 `--detail-page-inline-inset`，源 fallback 为 0。 |
| S 右栏滚动与居中正文 | `.scrollbar-stable` 3271，`.max-w-2xl` 2602，`.pt-panel` 5818、`.pb-panel` 5876，`.px-panel` 5581 | `flex:1`、纵向 auto、`scrollbar-gutter:stable`。正文 100% 宽，最大 672，padding 四侧 24；基准内容宽 624。标题是 S 的兄弟。 |
| T 工具栏和结果间隔 | `.gap-3` 3472、`.flex-wrap` 3422、`.justify-between` 3441，`gap-[var(--settings-section-gap,--spacing(10))]` 3511 | 横向可换行，居中对齐，两簇之间 gap 12，T 单行高 32、双行高 72。T 到 R 的 gap 40，正文底 padding 24。 |
| T 标签 | `.button-toolbar` 1568、`.rounded-button-toolbar` 3697、`.text-sm` 5964、`.leading-[18px]` 6097、`.gap-0.5` 3461、`.bg-segmented-selected` 4806 | 组内 gap 2，组宽随内容且 max 100%，横向 auto、纵向 hidden、隐藏滚动条。按钮高 28，padding `0 8px`，1 px transparent border、10 px 圆角，计数 margin-inline-start 2，文字和计数之间还有按钮 gap 4。字号／行高／字重 13 / 18 / 430。选中主前景、`--color-background-segmented-selected` 底，hover 用对应 hover token；普通态与计数用 `--color-text-tertiary`，普通 hover 用 `--color-background-secondary-ghost-hover`。焦点 2 px inset ring。 |
| Q 搜索图标、label、输入 | `.w-56` 2336、`.h-page-search` 1892、`.border-primary-outline` 4017、`.bg-page-search` 4785、`.icon-sm` 337 | 框宽 224、高 32、可收缩至可用宽；padding `0 10px`，gap 8，1 px solid border，圆角 10，无阴影。SVG 属性 16 × 16，CSS 生效为 18 × 18。输入 14 / 18 / 430，`min-width:0`、flex 1，基准宽 176。框为 `--color-background-page-search`，边线 `--color-border-primary-outline`，图标次级、占位三级文字。 |
| M 分组头 | `.min-h-toolbar` 2244、`.pb-1.5` 5835、`[data-settings-panel]` 的 `border-b`、`border-default` 15468–15469 | 边到边，最小高 46，底 padding 6，标题 14 / 21 / 500，主前景。底部 1 px solid `--color-border`，右侧预留布局 gap 16，无按钮。标题下列表包裹 gap 6，单个列表子节点时不产生额外间隔。 |
| L MCP 列表与分隔 | L 内联背景、`[data-settings-panel]` 15464、15466–15467、15478–15481，`> :not(:last-child)::after` 的相关规则 14906–14915 | 生效背景 transparent、border 0、radius 0、ring 0、overflow visible；行 `--settings-row-padding-inline:0px`。除末行外水平分隔线为绝对定位，底 0、两端 0、高 1，颜色 `--color-border`，不占布局。 |
| MR MCP 行和文字 | `@container/settings-row`、`.py-3` 5605、`.gap-6` 3480、`.text-sm` 5964、`.font-medium` 6142 | 水平 padding 0、纵向各 12，主簇与尾簇 gap 24，宽布局单行 52。左簇 gap 12，内层纵向文字 gap 2，名称 flex-wrap 簇 gap 4，字体 13 / 18.5714 / 500，长名称可换行。默认无行底、外框和行级阴影。 |
| MR MCP 尾部与设置按钮 | `min-w-[min(--spacing(40),40cqw)]` 2958、`.gap-2`、`.button-toolbar` 1568、`.aspect-square`，DOM 同时含基础 `rounded-lg` | 尾部 `min-width:min(160px,40cqw)`、max 100%，基准宽 160；操作簇宽 68，gap 8。按钮 28 × 28，SVG 16，水平 padding 0，边框 1 transparent，实测圆角 10，三级前景、透明底、hover 次级交互底，常显。 |
| G / SR 技能网格和行 | `.grid-cols-1` 3292、`.gap-2`、`.border-none` 3842、`.rounded-2xl` 3634、`.p-2` 5472、`.hover\:bg-text\/5` 9114–9116 | 单列 `minmax(0,1fr)`，行距 8。行 padding 8，圆角 16，border 0，shadow none，透明底；hover 为前景色 5% 的交互底。外行纵向 gap 10，单个内容子节点时不额外生效。内层两处水平 gap 均为 12；标题、描述正常时行实测高 60.125。 |
| SR 技能图标、文案与来源 | `.h-10.w-10.rounded-full.border`、`.icon-sm` 337、`.truncate` 3592、`.line-clamp-1` 1328、`.leading-relaxed` 6128、`.text-secondary` 6475 | 图标框 40 × 40，1 px `--color-border`，全圆角，图标 18 × 18、次级前景。名称 14 / 21 / 500，主前景；描述 13 / 21.125 / 430，次级前景，纵距 2。来源 13 / 18.5714 / 430、次级前景，尾部 gap 8。 |
| SM 更多操作 | `.Button-BZrLNX` 与伪元素 16642–16647，控件尺寸/变体 16660–16693，`.ButtonInner-Ku4XvS` 16781，`.group-hover\:visible` 7896、`.group-hover\:opacity-100` 7957、`.transition-opacity` 7123 | 按钮占 28 × 28，glyph 16 × 16，pill 圆角、border 0、shadow none。源 wrapper 默认 hidden/opacity 0，hover visible/opacity 1。wrapper opacity 150 ms `cubic-bezier(0.4,0,0.2,1)`、延迟 0。按钮颜色/opacity 与 hover 伪元素 150 ms `ease`、延迟 0；内部 span opacity 150 ms `ease`、延迟 100 ms。focus-visible 伪元素 outline 2 px、offset -1。 |
| W 开关按钮、轨道、滑块 | `.h-5.w-8`、`.h-4.w-4`、`.rounded-full`、`.bg-(--switch-track-color-checked)` 4256、`.text-(color:--switch-thumb-color)` 6308、状态色 9986、`.shadow-sm` 6847 | 按钮/轨道 32 × 20、轨道 border 0，滑块 16 × 16（含 1 px currentColor 描边），垂直对中，两者全圆角。滑块有效阴影 `0 1px 2px -1px`，源 alpha .08。用 `--switch-track-color-checked`、`--switch-track-color` 和 `--switch-thumb-color` 等 Pi token。关闭轨道以导出 CSS 的 `--switch-track-color` 作为语义证据。 |
| W 动效和方向 | `.transition-colors` 7122、`.transition-transform` 7125、`.duration-basic` 7153、`.ease-out` 7170、状态位移 9966、10090 及 RTL 12490、12492 | 开启实测 `translate:14px`，关闭选择器 `2px`，RTL 为 -14 / -2。轨道颜色及滑块 transform/translate 同步 150 ms，`cubic-bezier(0,0,0.2,1)`，delay 0。 |
| 交互边界与响应式 | 焦点环 9390、9445；`@media not all and (width >= 40rem)` 10558，`max-sm:w-full`、`flex-col`、`flex-wrap`、`items-stretch`、`justify-end` 10650–10674 | 标签、搜索和 MCP 设置按钮实测 duration 0，技能行本身 hover duration 0。主弹窗打开快照无 CSS animation。MCP 行在 640 CSS px 为横向，在 639 CSS px 为纵向且尾部撑满。 |

基准色来源见 CSS 中 `--color-text`、`--color-text-secondary`、`--color-text-tertiary`、`--color-surface`、`--color-background-secondary-ghost-hover` 等规则。对应 Pi token 见 [variables.css](../packages/ui/src/theme/variables.css)、[tokens.css](../packages/ui/src/theme/tokens.css) 和 [unlayered.css](../packages/ui/src/theme/unlayered.css)。阴影的偏移、模糊和扩散半径保留，阴影色使用 Pi 表面语义。

换行复核用了原始四个标签和临时删除不适用分支后保留的两个标签。原始 toolbar 在 800 px 视口实测 72 px、875 px 时为 32 px。裁掉分支后，保留导出中的计数时，660 px 为双行、680 和 720 px 为单行，400 px 下可用宽约 197.34 px，搜索随之收缩。实际阈值随计数宽度、窗口缩放与滚动条占位变化。测量基准中的外层 dialog、标题和正文位置不取自截图。

### B.2 MCP 整页详情

以下以 `mcp-detail/index.html` 的 1470 × 838、DPR 2 测量。被剔除字段的样式仅用于识别源分组层级，Pi 读取同一组排版值排布支持的内容。

| 源节点 | 选择器或属性来源 | 计算值及 Pi 落点 |
| --- | --- | --- |
| D、H、S、T、R | `.settings-dialog` 15944、`.settings-dialog-panel-header` 15949、`.scrollbar-stable` 3271、`.overflow-y-auto` 3604，`.max-w-2xl` 2602、section gap 3511 | 弹窗 1200 × 712.297，右栏宽 925，固定 H 高 110。S 高 602.297，居中正文 672 含左右各 24 padding，T、MB 和 MH 内宽 624。T 高 32，T 与 MB 相隔 40；MB、标题、字段和页末操作全部位于 S 的正常流。 |
| MB 返回行及按钮 | `.pb-panel` 5876、`.button-toolbar` 1568、`.rounded-button-toolbar` 3697、`.gap-1` 3463、`.text-tertiary` 6596、hover 9239 | 返回行高 52，底 padding 24，按钮源 64 × 28，宽度随文案，padding `0 8px`、gap 4、1 px transparent border、圆角 10。图标 16，文本 13 / 18 / 430；透明底、三级字色、悬停次级交互底，焦点 2 px，过渡 0 ms。 |
| MH 页头与操作槽 | `.heading-base` 348、`.flex-wrap` 3422、`.gap-4` 3475、`.gap-1.5` 3465、`.gap-2` 3468、HTML 内联 `--text-heading-md` | 源 `h1` 含 `heading-base electron:heading-lg`。生效字体 20 / 26.6 / 500，主前景，允许换行。header 与子行 gap 16，标题簇声明 gap 6，操作槽 gap 8，基准行高 28。操作槽源按钮高 28、圆角 10。Pi 用相同字号 13 / 18 / 430 与 28 px 槽位高度，在次级前景上显示实际启停状态。右端槽允许随标题行换行。 |
| MF 外组及说明 | `.relative`、`.gap-1.5` 3465、`.text-sm` 5964、`.text-secondary` 6584、`[data-settings-panel]` 覆盖 15464–15481 | `fieldset` 实测 border、padding、margin 为 0，容纳全宽 section。说明文字 13 / 18.5714 / 430，次级前景，与分组及末尾操作间 gap 6。分组外容器透明、border/radius/ring 为 0，相邻组边到边分隔 1 px。Pi 以有标题的只读 section 复用该槽。 |
| MF 各字段分组 | `.rounded-lg` 3701、`.px-3` 5533、`.py-2` 5601、`.gap-2`、`.gap-3` 3468/3472、`.bg-primary-soft` 4787、`.font-medium` 6142 | 各组 padding `8px 12px`、圆角 10、border 0、无影，主控件浅表面语义。组标题 14 / 21 / 500，单值组 gap 8、重复项组 gap 12，重复项间 gap 8。源输入 36 高、圆角 8、1 px 描边、水平 padding 10，来自 `.h-9` 1608 和其余输入类。Pi 只保留组布局与标题，值为 13 / 18.5714 / 430 只读文本，沿用源输入的排版字阶。 |
| MA 末尾操作 | `.justify-end` 3444、`.button-toolbar` 1568、`.rounded-button-toolbar` 3697、`.leading-[18px]` 6097 | 源样式为右对齐、正常流、高 28；按钮水平 padding 8、圆角 10、1 px border、13 / 18 / 430、主按钮语义、无阴影和过渡。Pi 操作为「重新探测」，以真实可操作状态渲染。 |
| 详情响应式 | `.max-w-2xl` 2602、`.px-panel` 5581、`.flex-wrap` 3422、`.break-words` 及 S 的 overflow | 原始四标签在 400 × 500 视口时详情内宽 197.34，标题操作行换行，S 保持纵向滚动、无横向溢出。Pi 窄屏沿用随内容换行，完整字段数量随已支持数据而变。 |

### B.3 技能详情 Dialog

以下以 `skill-detail/index.html` 的 1470 × 838、DPR 2 测量。圆角、边界、阴影几何和表面透明度保留，颜色映射到 Pi 主题 token。

| 源节点 | 选择器或属性来源 | 计算值及约束 |
| --- | --- | --- |
| SD 面板 | `.w-[600px]` 2509、`.h-[720px]` 1841、`.max-w-[92vw]` 2718、`.max-w-full` 2862、`.max-h-full` 2061、`.rounded-3xl` 3637，源 fixed 居中与 `.overflow-hidden` | border box 600 × 720，位置 x=435、y=59。两条 max-width 共存，生效的是 100%；max-height 100%，包含块为原定位层的 100vw × 100dvh。400 × 500 实测填满包含块。圆角 20，border 0、margin/padding 0、裁切面板溢出，transition 0 ms、animation none。 |
| SD 表面与投影 | `.ring-[0.5px]` 6860、`.ring-border` 6918、`.shadow-lg` 6838、`.bg-surface-elevated-secondary/90` 4831–4833、`.backdrop-blur-xl` 7051 | 提升表面色 90%，外环 0.5 px，非透明投影 `0 4px 8px -2px`（源 alpha .10），`backdrop-filter:blur(24px)`。遮罩作为外部兄弟沿用 `.settings-dialog-backdrop` 15943。 |
| SB 主列 | `.body-ADRAW0` 16260、`.h-full` 1889、`.min-h-0` 2069 | 纵列撑满面板，gap 0，四侧 padding 20。常规正文基线 14 / 21 / 430。隐藏描述依原关联，不参与尺寸。 |
| SH 图标区、标题、副标题 | `.section-zmz5Xf:nth-child(1 of :not(.sr-only))` 16263、`.gap-3` 3472、`.gap-1` 3463、`.heading-dialog` 349–350、`.font-semibold` 6146、`.text-lg` 5962、`.icon-sm` 337 | 首个可见 section 上 padding 0。基准宽 560、高 108。两层圆形图标容器均 40 × 40，1 px 语义边线，内部 SVG 18 × 18；图标到标题簇 gap 12。标题 20 / 28 / 600、正常字距、主前景；副标题 16 / 24 / 430、次级前景，两者 gap 4。 |
| SC 中部与正文滚动 | `.section-zmz5Xf` 16261、`.overflow-y-auto` 3604、`.pt-4` 5771、`.p-4` 5476、`.rounded-xl` 3710、`.border-border/70` 3968–3970、`.bg-surface-secondary/40` 4852–4854 | 中段 flex:1、min-height:0、上 padding 12，源外层滚动容器为 560 × 512，内列顶部再留 16。正文边框外盒 560 × 496、圆角 12、1 px 语义边界 70%、次级表面 40%。内滚动盒 558 × 494、padding 16，无额外阴影。源占位正文 13 / 18.5714 / 430，Pi 元数据复用此正文排版。 |
| SF 底部行 | `.body-ADRAW0 > .footer-laIpwZ:nth-child(n+2 of :not(.sr-only))` 16264、`.gap-3` 3472、`.justify-end` 3444、`.button-toolbar` 1568、`.rounded-full` 3699 | 外层距离正文 20，宽 560、高 28，flex-wrap、gap 12、末端对齐，与面板底部相隔 20。保留右端按钮的 28 高、全圆角、水平 padding 8、1 px 布局边框和 13 / 18 / 430 字阶，以 Pi 主操作色展示「关闭」。 |
| SA 顶部控件簇 | `.absolute` 480、`.top-5` 672、`.right-5` 796、`.gap-1` 3463、`.gap-2` 3468、`.h-token-button-composer` 1896 | 绝对定位，顶部和右端各 20，基准 96 × 28；内开关到更多 gap 8，更多组到关闭 gap 4。开关按钮 32 × 28，内轨道 32 × 20、滑块 16 × 16，计算色与 150 ms ease-out 按 B.1 的 W 规则。RTL 用对应逻辑端。 |
| ST 更多、顶部关闭 | `.Button-BZrLNX` 16642–16647、尺寸 16660–16693、`.ButtonInner-Ku4XvS` 16781、`.p-1`、`.icon-xs` 336 | 更多常显 28 × 28，全圆角，图标 16，button/pseudo 150 ms ease，内 span opacity 150 ms ease／100 ms delay，细节沿用 B.1 的 SM 按钮值。关闭 24 × 24、padding 4、圆角 4，图标实测 16。默认底透明、hover 次级交互底，字色为约 80% 前景，焦点环 2 px。 |
| 主题与动态效果 | SD 表面 token、SM/W 的持续时间与 B.1 动效规则 | 同一 CSS 在模拟深色下切换提升表面及主前景，不改几何。源在减少动态效果模拟下的开关和更多仍为 150 ms，Pi 实现按 6.5 抑制非必要过渡。 |

### B.4 技能详情更多菜单

| 源节点 | 选择器或属性来源 | 计算值及约束 |
| --- | --- | --- |
| SW 锚点 | `[data-radix-popper-content-wrapper]` 上的内联 fixed、transform、`--radix-popper-available-*`，SME 的 `data-side="bottom"`、`data-align="end"` | 基准 ST 的 x=959、y=79、右端 987、下沿 107。SW x=863.5、y=111，上距按钮 4，SW 右端约 987.04。菜单内层 margin 1，因此其可见盒顶部为 112。运行时重新计算坐标，用右端对齐及碰撞处理。 |
| SME 菜单盒 | `.min-w-[120px]` 2941、`.m-px` 1066、`.rounded-2xl` 3634、`.p-[var(--app-menu-gutter,var(--spacing))]` 5497、内联 max-width/max-height | min-width 120，基准三项正文盒 121.539 × 93.711。margin 1、padding 4，16 圆角、border 0，纵向 auto。宽度受 `min(可用宽,100vw - 16px)` 约束，最大高度在 zoom=1 时为 `min(100vh - 16px, Radix 可用高度 - 2px)`，基准最大 719。Pi 项数改变时按内容重算。 |
| SME 表面、阴影、动效 | `.bg-surface-elevated-secondary/90` 4831–4833、`.ring-(--color-border-overlay)` 6893、ring 宽度 6854、`.shadow-(--shadow-dropdown-overlay)` 6769、`.backdrop-blur-sm` 7050 | 提升表面色 90%、边环 0.5 px，阴影有效层 `0 0 0.5px` 及 `0 8px 16px -4px`，源后一层 alpha .12。背景模糊 8。菜单面板过渡和入场动画均为 0 ms。 |
| SI 菜单项与文本 | `.itemBase-Uk8vyp` 16200–16202、`.itemInteractive-A3p9wI:hover`、`:focus` 16206–16208、`.rounded-xl` 3710、`.truncate` 3592 | 每项高 28.570、padding `5px 8px`、圆角 12、border 0、shadow none。内容簇 gap 6，主前景 13 / 18.5714 / 430，文本单行截断。默认透明，焦点或 hover 即时使用次级交互底色，过渡 0 ms。Pi 保留该行布局和相应高亮；超长文本有完整可访问名称。 |

## 附录 C　源节点到 Pi 组件与文件路径

按源祖先及兄弟顺序组合。纯布局 wrapper 由对应布局组件承接。列表、行、开关、详情头、正文与操作区按职责分文件。下表为实现目标；复用现有 Dialog、Menu、Tabs、SearchInput、IconButton、Switch。共享组件默认尺寸与附录 B 不一致时，通过集成作用域的 variant 或类覆盖。技能 Dialog、Menu 的 portal 内容分别带独立作用域类。

| 源 DOM 节点 | Pi 组件与保留的层级 | 文件路径（仓库相对） |
| --- | --- | --- |
| D 模态标题、左右列、X | `SettingsDialog` 组合 `Dialog`、模态标题、左右布局、后置关闭按钮。 | `packages/web/src/features/settings/settings-dialog.tsx`、`packages/ui/src/components/dialog.tsx` |
| N 侧栏、导航头、设置搜索、导航列表与当前项 | `SettingsNavigation`、共享 `SearchInput`，由 `settingsGroups` 提供数据。 | `packages/web/src/features/settings/settings-navigation.tsx`、同目录 `settings-sections.tsx`、`packages/ui/src/components/search-input.tsx` |
| P 外层、固定 H 与滚动 S | `IntegrationsPanel` 保留 `data-settings-panel="true"`，组合兄弟 `IntegrationHeader`、`IntegrationScrollArea`。S 持有居中内容 wrapper。 | `packages/web/src/features/settings/integrations/integrations-panel.tsx`、同目录 `integration-header.tsx`、`integration-scroll-area.tsx`、`integrations.css` |
| T/R stack、T 标签及 Q 搜索 | `IntegrationTabLayout` → `IntegrationToolbar`、活动 `TabsContent`。工具栏内标签组 → 两个标签 → 内嵌计数，搜索作为标签组兄弟。 | `packages/web/src/features/settings/integrations/integration-tab-layout.tsx`、同目录 `integration-toolbar.tsx`、`integration-search.tsx`、`packages/ui/src/components/tabs.tsx`、`packages/ui/src/components/search-input.tsx` |
| R/mcp、M 管理器、服务器分组、L 列表和 MR 行 | `McpPanel` 固定命名组 M，列表态渲染 `McpServerSection` → `McpServerList` → `McpServerRow`。 | `packages/web/src/features/settings/integrations/mcp/mcp-panel.tsx`、同目录 `mcp-server-section.tsx`、`mcp-server-list.tsx`、`mcp-server-row.tsx` |
| MR 行尾设置和 W 开关 | `McpServerSettingsButton` 使用共享 `IconButton` 通知 M 打开详情；兄弟 `McpServerSwitch` 使用共享 `Switch`。 | `packages/web/src/features/settings/integrations/mcp/mcp-server-settings-button.tsx`、同目录 `mcp-server-switch.tsx`、`packages/ui/src/components/icon-button.tsx` |
| A.2 的 MD、MB 返回与 MH 页头 | `McpServerDetailsPage` 作为 M 的详情分支，组合先置 `McpDetailBack` 和后置详情内容列。内容列中的 `McpDetailHeader` 持有名称和实际启停状态槽。 | `packages/web/src/features/settings/integrations/mcp/mcp-server-details-page.tsx`、同目录 `mcp-detail-back.tsx`、`mcp-detail-header.tsx` |
| A.2 的 MF 说明与字段分组、MA 末尾操作 | `McpDetailFields` 组合条件说明、`McpDetailFieldGroup` 的只读配置和探测组，以及末尾的 `McpDetailActions`。「重新探测」使用现有按钮组件与当前上下文查询。 | `packages/web/src/features/settings/integrations/mcp/mcp-detail-fields.tsx`、同目录 `mcp-detail-field-group.tsx`、`mcp-detail-actions.tsx`、`packages/ui/src/components/button.tsx` |
| R/skills、G 列表、SR 行、SM 更多、W 开关 | `SkillsPanel` → `SkillList` → `SkillRow`。行主区为原生详情按钮，尾部 `SkillActions` 依次组合来源、`SkillMoreMenu` 和 `SkillSwitch`。 | `packages/web/src/features/settings/integrations/skills/skills-panel.tsx`、同目录 `skill-list.tsx`、`skill-row.tsx`、`skill-actions.tsx`、`skill-more-menu.tsx`、`skill-switch.tsx` |
| A.3 的 SD、SB 与 SH | `SkillDetailsDialog` 组合 `DialogContent`；正文主列 `SkillDetailsLayout` 持有隐藏描述，首个可见 section `SkillDetailsHeader` 持有图标、标题与副标题。 | `packages/web/src/features/settings/integrations/skills/skill-details-dialog.tsx`、同目录 `skill-details-layout.tsx`、`skill-details-header.tsx`、`packages/ui/src/components/dialog.tsx` |
| A.3 的 SC 正文滚动槽与 SF 底部操作行 | `SkillDetailsBody` 保留尺寸、包裹和内滚动层，呈现安全的技能元数据。`SkillDetailsFooter` 在末端使用真实 `DialogClose`。 | `packages/web/src/features/settings/integrations/skills/skill-details-body.tsx`、同目录 `skill-details-footer.tsx`、`packages/ui/src/components/button.tsx` |
| A.3 的 SA、ST 和顶部关闭 | `SkillDetailsActions` 是 SB 的后置兄弟，内部一簇为 `SkillSwitch`、`SkillMoreMenu`，末项为共享 `DialogCloseButton`。顶部开关容器高 28，沿用 W 轨道和滑块。 | `packages/web/src/features/settings/integrations/skills/skill-details-actions.tsx`、同目录 `skill-switch.tsx`、`skill-more-menu.tsx`、`packages/ui/src/components/dialog.tsx` |
| A.4 的 ST + SW → SME → SI | `SkillMoreMenu` 组合 `MenuTrigger` 和 `SkillMoreMenuContent`，通过共享 Radix `MenuContent` 输出独立 portal 包裹及 `MenuItem`。覆盖共享菜单默认最小宽，使用 B.4 的 120 px。列表和详情共用外观与锚定约束，各自传入 6.3 定义的真实动作。 | `packages/web/src/features/settings/integrations/skills/skill-more-menu.tsx`、同目录 `skill-more-menu-content.tsx`、`packages/ui/src/components/menu.tsx`、`packages/ui/src/components/icon-button.tsx` |
| W 轨道和滑块 | 共享 `Switch` 的集成紧凑规格输出 button → aria-hidden 轨道 span → 滑块 span。列表与 Dialog 的按钮外高可独立于轨道。 | `packages/web/src/features/settings/settings-controls.tsx` |
| Pi 状态槽与读写 | 复用状态组件及资源查询。MCP 在整页分支内调用当前列表查询的重读；技能详情开关复用列表策略和忙态。技能缓存键与 Composer 一致。 | `packages/web/src/features/settings/integrations/integration-ui.tsx`、同目录 `queries.ts`、`mcp/use-mcp-server-enabled.ts`、`skills/use-skill-enabled.ts` |
| 源市场、目录、插件和应用分支、MCP App、编辑表单、技能外部动作 | 移除对应节点。 | — |

### C.1 Pi 设置壳与 MCP 整页详情目标树

```text
SettingsDialog [dialog]
├─ DialogTitle 设置（隐藏文本）
├─ 左右布局
│  ├─ SettingsNavigation [nav] > 固定标题／设置搜索 + 滚动导航
│  └─ IntegrationsPanel [P, data-settings-panel=true]
│     └─ 内容壳
│        ├─ IntegrationHeader [H] > header > 标题行 > 集成／副标题
│        └─ IntegrationScrollArea [S] > 居中正文 > 源布局 wrapper
│           └─ IntegrationTabLayout [Tabs]
│              ├─ IntegrationToolbar [T]
│              │  ├─ TabsList [tablist]
│              │  │  ├─ TabsTrigger [tab] MCP > span 计数
│              │  │  └─ TabsTrigger [tab] 技能 > span 计数
│              │  └─ IntegrationSearch [Q] > SearchInput
│              │     ├─ 装饰搜索图标槽
│              │     ├─ label[for=资源搜索 ID]
│              │     └─ input[type=text][role=searchbox]
│              └─ TabsContent [R, tabpanel] > 当前面板模板
│                 ├─ McpPanel [M, group] > 以下两个状态互斥
│                 │  ├─ McpServerSection > 「服务器」分组头 + 列表包裹
│                 │  │  └─ McpServerList [L, list]
│                 │  │     └─ McpServerRow [MR, listitem] ×N
│                 │  │        ├─ 名称簇
│                 │  │        └─ 尾簇 > 控件簇
│                 │  │           ├─ McpServerSettingsButton > 设置按钮 → 进入 MD
│                 │  │           └─ McpServerSwitch > Switch [W]
│                 │  └─ McpServerDetailsPage [MD]
│                 │     ├─ McpDetailBack [MB] > 返回按钮 → 恢复列表
│                 │     └─ 详情内容列
│                 │        ├─ McpDetailHeader [MH] > 标题 ＋ 实际启停状态槽
│                 │        └─ McpDetailFields [MF]
│                 │           └─ 命名 section > 分组包裹
│                 │              ├─ 异常说明（按状态）
│                 │              ├─ 只读分组列表
│                 │              │  ├─ McpDetailFieldGroup 配置摘要
│                 │              │  └─ McpDetailFieldGroup 探测结果
│                 │              └─ McpDetailActions [MA] > 重新探测（可执行时）
│                 └─ SkillsPanel > SkillList [G, list]
│                    └─ SkillRow [SR, listitem] ×N > 内容行
│                       ├─ 详情按钮 > 图标框 ＋ 名称与描述 → 打开 SD
│                       └─ SkillActions > 尾部控件簇
│                          ├─ 来源
│                          ├─ SkillMoreMenu [SM] > 更多 → 菜单项「查看详情」→ 打开 SD
│                          └─ SkillSwitch > Switch [W]
└─ DialogCloseButton [X]
```

### C.2 Pi 技能详情 Dialog 目标树

```text
SkillDetailsDialog [SD, dialog, portal]
├─ SkillDetailsLayout [SB]
│  ├─ DialogDescription [id=SD-desc, sr-only]
│  ├─ SkillDetailsHeader [SH]
│  │  └─ 顶部列
│  │     ├─ 图标槽
│  │     └─ 文本簇 > 标题[id=SD-title] ＋ 副标题
│  ├─ SkillDetailsBody [SC]
│  │  └─ 外滚动包裹 > flex 正文流 > 边框画布 > 可聚焦内滚动区 > 技能元数据
│  └─ SkillDetailsFooter [SF] > 右侧关闭按钮
└─ SkillDetailsActions [SA]
   ├─ 操作组
   │  ├─ 开关包裹 > SkillSwitch > Switch [W] > 轨道 > 滑块
   │  └─ SkillMoreMenu > MenuTrigger [ST] → 菜单 portal
   └─ DialogCloseButton
```

### C.3 Pi 技能详情菜单目标树

```text
SkillMoreMenu（逻辑上属于技能 Dialog）
├─ MenuTrigger [ST, button, aria-haspopup=menu] > 内容 span > 装饰图标
└─ SkillMoreMenuContent [Radix portal]
   └─ SW [data-radix-popper-content-wrapper]
      └─ MenuContent [SME, role=menu, aria-labelledby=ST-id, data-align=end]
         └─ MenuItem [SI, role=menuitem]
            └─ div[data-menu-row-content] > span 查看技能信息 → 定位并聚焦 SC 信息区
```

列表菜单复用 C.3 的 portal 及菜单行，使用列表的 SM 触发器和「查看详情」动作。源码证据中的菜单项与 Pi 实际动作按第 4 节映射。

规范依据见 [需求开发规范](requirement-development-standard.md)。
