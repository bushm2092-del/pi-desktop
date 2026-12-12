# Pi Desktop 首版需求

首版先搭基础架构，在 macOS Apple Silicon 上跑通一个本地项目的基本对话。用户可以打开目录、新建或打开 Pi 会话、发送文本、看到流式回复并停止生成。桌面壳和浏览器使用同一套前端和同一个本地服务。

## 工作区布局

左侧是项目和会话导航，中间是当前会话，输入框固定在会话区底部。右侧区域在有实际内容时再打开。应用名称使用 **Pi**，主题、比例、间距和组件样式独立设计，通过 `packages/ui` 的 CSS 变量统一管理。首版只为可用功能提供入口。

- `WorkspaceLayout` 负责分栏和区域布局。
- `ProjectNavigator` 组合项目选择和会话列表。
- `SessionHeader`、`ConversationTimeline` 和 `Composer` 组合成当前会话界面。
- 基础按钮、对话框、菜单和输入组件优先从 `packages/ui` 复用。业务 JSX、Hook 和状态放在对应的功能目录。

## 首版架构和验收

| 范围 | 首版交付 | 验收方式 |
| --- | --- | --- |
| pnpm monorepo | `packages/desktop`、`web`、`server`、`core`、`protocol`、`client`、`storage` 与 `ui` 按职责组织 | 前端和 `core` 通过协议隔开，后端能在 Electron 之外独立启动 |
| 桌面壳和前端 | Electron 加载 `packages/web` 的构建产物，前端用 Vite，桌面用 `electron-builder` 打包 | 桌面窗口和浏览器可以连接同一个本地服务 |
| 项目与会话 | 选本地项目目录，列出该目录的 Pi 会话，新建或打开一个会话 | 已有 Pi 会话能读取。重启应用后能重新打开项目和会话 |
| Pi 对话 | `core` 用 Pi SDK 读取现有模型配置，支持文本输入、流式文本输出、失败提示和停止 | 使用已有模型配置，完成一次发送、流式响应和取消。错误可以在界面看到 |
| 协议与持久化 | 业务通信使用 WebSocket 上的标准 JSON-RPC 2.0。Pi 管对话历史，SQLite 管项目数据 | 请求可对应响应，通知落到正确会话。重连后可重新读取会话，避免自动重复发送同一条消息 |

## 前端组织

前端使用 TypeScript、React 19、shadcn/ui、Radix、Tailwind CSS v4 和 Zustand。`packages/ui` 保存共用组件和主题，`packages/client` 保存 WS 连接和订阅，`packages/web` 只负责前端呈现与交互。需要路由、查询缓存或代码高亮时，再按实际功能接入对应依赖。

```text
packages/
  web/src/
    layout/                   共用工作区布局
    features/
      projects/               目录选择和项目导航
      sessions/               会话列表、新建和恢复
      conversation/           会话标题、消息流和停止操作
      composer/               文本输入和发送
  desktop/                    Electron 桌面壳和打包
  server/                     本地服务、WS 和请求分发
  core/                       Pi SDK 与会话逻辑
  protocol/                   JSON-RPC 2.0 和业务消息类型
  client/                     WS 客户端和订阅
  ui/                         共享组件和 Pi 主题
  storage/                    SQLite 数据访问和迁移
```

## 后续范围

- Pi 插件管理、`withDesktop(pi)`、插件面板、旧 TUI 扩展兼容和内嵌终端。
- 会话搜索、置顶、归档、模型切换界面、附件、Git 差异审查和工作树。
- 远程接入、移动端、自动化和用量界面。

首版只建立上述基础模块。工作区的长期开发约定见 [AGENTS.md](../AGENTS.md)。 [Pi SDK](https://docs.pi.dev/latest/sdk)
