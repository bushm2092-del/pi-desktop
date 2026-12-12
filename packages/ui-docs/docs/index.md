# 组件总览

浏览 Pi Desktop 共享组件的用法和交互状态。组件示例使用应用中相同的 React 实现和主题变量。

可通过侧栏查找组件，或在[图标库](/icons)搜索并复制导入语句。

消息正文使用 `--message-font-size`（14px），代码使用 `--message-code-font-size`（12px）。辅助说明使用 `text-secondary`。

## 通用

- [Button 按钮](/components/button) · 触发页面操作，支持语义颜色、尺寸和交互状态。
- [IconButton 图标按钮](/components/icon-button) · 用于紧凑工具栏和导航的纯图标操作。
- [Avatar 头像](/components/avatar) · 展示用户或服务头像，图片缺失时显示回退内容。
- [PiLogo 品牌标识](/components/pi-logo) · 可随当前文字颜色和尺寸缩放的 Pi 标志。

## 数据录入

- [Input 输入框](/components/input) · 默认继承表单样式，支持文本、密码、地址和禁用状态。
- [SearchInput 搜索框](/components/search-input) · 带搜索图标和无障碍标签的紧凑输入框。
- [Select 选择器](/components/select) · 从预设选项中选择一个值。

## 导航与浮层

- [Tabs 标签页](/components/tabs) · 在同一区域切换内容，标签可显示计数。
- [Menu 菜单](/components/menu) · 展示操作项、快捷键、分组和子菜单。
- [Dialog 对话框](/components/dialog) · 在浮层内承载设置或需要确认的操作。
- [Tooltip 文字提示](/components/tooltip) · 为需要额外说明的控件提供简短提示。
- [RightPanel 右侧面板](/components/right-panel) · 展示右侧面板在空状态及选择项目后的布局。

## 数据展示

- [Markdown 富文本](/components/markdown) · 展示 Markdown、表格、代码和其他格式化内容。
- [DiffView 代码差异](/components/diff-view) · 通过行号和颜色展示代码的新增、删除和上下文。
- [FileChangesCard 文件变更](/components/file-changes-card) · 汇总本轮修改的文件和增删行数。
- [ShellBlock 命令输出](/components/shell-block) · 以等宽样式展示命令和终端输出。
- [CollapsibleRow 折叠行](/components/collapsible-row) · 按需展开详情，收起时保留简短摘要。
- [MarqueeText 滚动文本](/components/marquee-text) · 在窄空间内展示长文本，悬停时查看完整内容。

## 会话

- [ComposerButton 输入区按钮](/components/composer-button) · 面向聊天输入区的文本和图标按钮。
- [Assistant Message 助手消息](/components/assistant-message) · 查看流式回复、工具活动和文件变更等消息状态。
- [User Message 用户消息](/components/user-message) · 展示用户发出的对话内容和相关附件。
- [MessageActions 消息操作](/components/message-actions) · 承载复制、朗读和更多操作。
- [TimeSeparator 时间分隔](/components/time-separator) · 在消息之间标注时间和日期。
- [ActivityRow 活动记录](/components/activity-row) · 展示运行过程中可展开的活动明细。
- [TurnDisclosure 轮次摘要](/components/turn-disclosure) · 折叠或展开一次运行的摘要。
