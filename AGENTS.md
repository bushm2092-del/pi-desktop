# pi-desktop 开发约定

pi-desktop 使用 pnpm monorepo。桌面、Web 和未来的移动端共享同一个后端，核心能力放在 `core` 层。桌面壳、前端和后端可以独立开发。

## 开发原则

### 界面与组件

- 写或改任何界面前，先读 [`packages/ui/DESIGN.md`](packages/ui/DESIGN.md)。颜色、字号、控件尺寸、圆角、浮层和组件选用都以它为准，并遵循其中的 Do's and Don'ts。新增或修改共享组件、主题变量后，同步更新 `DESIGN.md` 和 `packages/ui-docs` 里的文档页。
- 优先检查 `packages/ui` 和 shadcn/ui。已有合适的组件就直接复用或组合，不在页面文件里重写弹窗、下拉菜单、按钮等组件。
- 仓库缺少的 shadcn 基础组件，用 CLI 添加到 `packages/ui`。配置好 `packages/web` 和 `packages/ui` 的 `components.json`，让 Web 包的 `aliases.ui` 指向共享 UI 包。从仓库根目录运行 `pnpm dlx shadcn@latest add button dialog --cwd packages/web`，按需替换组件名。参考 [shadcn/ui Monorepo](https://ui.shadcn.com/docs/monorepo)。
- 样式复用现有 CSS 变量和主题类。颜色、边框、圆角和主题相关尺寸优先用已有变量，例如 `bg-background`、`text-foreground`。新增语义样式时，把变量放进共享主题。
- 视觉风格遵循现有界面。优先复用 [共享图标组件](packages/ui/src/components/icons/)，需要补充图标时参考 [图标设计稿](docs/ui-reference/icons/) 中的 SVG 和预览图。
- 功能要考虑跨端，桌面端，web，移动，所以功能能坐在后端就做在后端，前端公用浏览器环境。
### 国际化

- Web 和共享 UI 中面向用户的文案使用 Lingui，新增或修改文案时同步维护英文和简体中文消息目录。标签、占位符、操作按钮、错误和无障碍名称遵循同一规则。
- Pi SDK 或插件返回的动态提示和选项在展示层集中映射。已知文案按当前语言显示，未知文案保留原文。品牌名、URL、示例代码、选项 ID 和提交值保留原值。
- 修改动态交互时，验证中英文下的显示文案以及传回 SDK 的选项值。

### 代码结构

- 可复用的能力统一封装。按职责提取成工具函数、React 组件、Hook 或服务，让调用方共享同一份实现。
- 按功能拆模块。页面只负责组合界面，数据订阅、消息处理和业务逻辑放到各自负责的模块。
- 按功能分文件夹，相关实现放在一起。一个功能涉及多个组件、Hook、状态或数据访问时，在自己的目录里继续拆分。真正跨功能使用的代码再移到共享包。
- 不要把多个功能堆在同一个文件里。即使现在写在一个文件里还能接受，后续也会不断膨胀，所以开始写代码或设计时就要拆开。
- 代码保持简洁，结构清晰，不写冗余代码。
- 入口处校验参数和外部数据，业务代码直接使用校验结果。保留处理真实错误和取消所需的分支，去掉重复判断和没有实际用途的兜底。

### 开发方式

- 现在是 dev 阶段，产品没上线。
- 修改不必追求最小改动，也不用考虑修复成本，朝着最好维护的架构去改。
- 不考虑兼容性。用户没有明确要求时，不写兼容代码，直接破坏性更新。
- 遇到问题先定位根本原因再修改，避免只修一处，让其他调用方或以后引用的组件、函数再次出现同样的问题。
- 不做 demo。每个功能都严格按需求 1:1 实现，达到可用于生产的状态。

## 工作区与技术栈

- 使用 TypeScript 和 pnpm monorepo。所有工作区包统一放在 `packages/`，根目录的 `pnpm-workspace.yaml` 匹配 `packages/*`。内部依赖使用 `workspace:*`，共享依赖版本通过 pnpm catalog 管理。
- 桌面端使用 Electron，打包用 `electron-builder`。前端使用 React 19、shadcn/ui（Radix）、Tailwind CSS v4 和 Zustand，开发和构建用 Vite。
- 后端使用 Node.js、`ws` 和 SQLite，可独立于 Electron 启动。Express 可用于静态资源托管，客户端业务请求和服务端推送统一走 WebSocket。HTTP Upgrade 用于建立 WS 连接。
- Zustand 保存输入草稿、侧栏开关等本地 UI 状态等公共数据。会话、运行进度和工具结果以服务端为准。使用 TanStack Query 时，查询函数调用共享 WS 客户端。

| 目录 | 职责 |
| --- | --- |
| `packages/desktop` | Electron 主进程、preload、桌面打包，加载共用的 Web 前端 |
| `packages/web` | React 路由、页面和业务界面，供桌面和浏览器共用 |
| `packages/server` | WS 连接、鉴权、JSON-RPC 分发，组装核心能力和存储 |
| `packages/core` | Pi SDK 和 Agent 会话核心能力 |
| `packages/plugins` | 内置 Pi 插件和工具注册，按插件分目录 |
| `packages/protocol` | 项目的 JSON-RPC 类型、消息定义和运行时校验 |
| `packages/client` | 跨端 WS 客户端、请求关联、事件订阅和断线恢复 |
| `packages/ui` | shadcn 组件、共享界面组件和主题变量 |
| `packages/storage` | SQLite 数据访问和迁移 |

保持依赖方向清晰。前端通过 `client` 访问 `server`。`server` 调用 `core`，并提供存储实现。`core` 使用 Pi SDK，通过接口访问存储，与 Electron、React 和 WebSocket 解耦。未来移动端复用 `protocol` 和 `client`。

`core` 通过 `@pi-desktop/plugins` 的统一入口加载内置插件。插件依赖 Pi SDK 和共享协议，通过注入接口使用宿主能力，不反向依赖 `core`、`server` 或桌面端。

## 通信协议

- 业务通信使用 WebSocket 上的标准双向 JSON-RPC 2.0。请求、响应和通知均遵循规范，并携带 `"jsonrpc": "2.0"`。
- 项目自行定义连接初始化流程、业务方法、参数、返回值、业务错误和通知，在 `packages/protocol` 中统一声明和校验，由客户端和服务端共享。协议错误使用 JSON-RPC 2.0 标准错误码。
- 请求和响应通过请求 ID 关联。流式输出、运行进度和完成状态通过通知推送。审批或用户输入等需要回应的操作可以由服务端发起请求。重连后恢复当前会话和运行状态，避免重复提交同一轮。

## 与 Pi TUI 共享配置和数据

Pi Desktop 是 Pi 的另一个交互客户端。用户在 Pi TUI 和 Desktop 之间切换时，应能直接使用已有配置和资源，无需重新登录、安装或迁移。

- 通过 Pi SDK 解析服务端实际使用的数据目录、项目目录和会话目录，尊重用户的路径覆盖和项目信任设置。远程连接时以服务端环境为准。
- 通过 Pi 原有机制读写全局和项目配置，复用模型、认证凭据、插件包、Skills、提示词模板和 MCP 配置。不在桌面端另存一份需要同步的 Pi 配置或凭据。
- 界面要区分当前会话、项目、Pi 全局和仅限桌面端的设置。修改共享配置、退出登录或卸载共享插件等操作会影响 Pi TUI 时，在操作前明确标注影响范围。
- Pi 的 `SessionManager` 管理对话历史和分支。桌面端独有的布局、功能开关和偏好单独管理。SQLite 保存项目元数据、会话索引和桌面端设置，数据库结构变更通过迁移处理。

## 后续插件接入

首版范围以[首版需求](docs/v1-requirements.md)为准。插件接入约定适用于后续版本。

- 用 Pi SDK 和 `DefaultResourceLoader` 加载用户已安装的插件，项目级扩展按 Pi 的信任规则加载。安装、更新和卸载沿用 Pi 的包管理机制及对应的全局或项目配置。插件自身的设置优先沿用插件原有的存储方式。
- 保留原版 Pi 的插件包格式、入口和生命周期。主动适配桌面的插件可以用 `withDesktop(pi)` 访问可选的 `desktop` 接口。Proxy 只处理新增的桌面能力，其余调用转给原版 Pi。会话关闭或重载时清理对应的面板、按钮和订阅。

## 变更验证

- 涉及共享接口时检查所有调用方。
- 改动协议、会话或插件生命周期时，检查握手、流式输出、取消、重连和清理中受影响的路径。仓库有对应脚本时，运行受影响工作区的类型检查和测试。
