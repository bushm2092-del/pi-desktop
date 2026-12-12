# Pi Desktop 配置

Pi Desktop 服务端在启动时读取 `~/.pi/pi-desktop.json`。桌面应用、Web 开发服务器和独立服务端使用同一份配置。远程连接时，在运行 Pi Desktop 服务端的设备上配置。

默认数据库是 `~/.pi/pi-desktop.sqlite`，用于保存会话索引、项目和偏好。首次启动时，如果新库尚未建立，服务端会从 `~/.pi-desktop/workspace.sqlite` 迁移已有数据并保留旧库。已设置 `PI_DESKTOP_DB` 时，服务端继续使用指定的数据库。Pi SDK 继续管理 `~/.pi/agent/` 下的会话历史、模型和凭据。

在配置文件中将 `conversationWorkspaceRoot` 设为工作目录的绝对路径。修改后重启服务端。

```json
{
  "conversationWorkspaceRoot": "/Users/you/Projects/PiChats"
}
```

未配置此字段时，默认使用 `~/.pi/workspaces`。可用环境变量 `PI_DESKTOP_CONFIG` 指定另一份配置文件的绝对路径。

- 首次创建普通聊天时，服务端在根目录下按会话 ID 创建独立子目录。同一聊天的 Agent 工具和右侧终端都以此目录启动。
- 新建时选了项目的聊天沿用对应的项目目录。已有聊天使用原来的工作目录，修改配置只影响之后创建的普通聊天。
- 改名、移动和归档保留聊天的工作目录。删除聊天会删除对应的会话历史，工作目录及其中的文件由用户管理。
- 从历史消息分支或重试会继承原聊天的工作目录，继续使用该轮消息引用的文件。普通聊天的工作目录用于组织文件，Agent 和终端的访问权限仍由操作系统和 Pi 设置决定。

## 项目文件夹

在浏览器里创建项目或从桌面端选择远程设备时，由所选设备的服务端列出目录。默认可浏览该设备用户主目录中实际存在的 `Projects`、`projects`、`Developer`、`Documents`、`Desktop`、`workspace` 和 `workspaces`。

在对应设备的同一配置文件中设置 `projectBrowseRoots` 可替换默认目录。填写最多 32 个绝对路径，然后重启该设备的 Pi Desktop 服务端。

```json
{
  "projectBrowseRoots": ["/home/you/code", "/mnt/team/projects"]
}
```

浏览器只显示目录，并跳过以 `.` 开头的隐藏目录、常见系统和凭据目录，以及符号链接。本机 Electron 使用操作系统的文件夹选择器。

## 内置插件

在「设置 → Agent 资源 → 插件」中可分别控制浏览器自动化和 CodeMode。设置保存在当前工作区的服务端，下一次 Agent 运行开始时生效，不会改变正在运行的工具。

- **浏览器自动化**默认开启。仅从本机桌面窗口启动的 Agent 运行可操作内嵌浏览器。关闭 CodeMode 时，Agent 仍可直接调用浏览器工具。
- **CodeMode** 默认开启。开启后，Agent 可在脚本中组合调用会话工具；同时开启浏览器自动化时，脚本可用 `taskSpace()` 和 `page.*` 操作浏览器。单独开启 CodeMode 不会授予浏览器访问权限。

## MCP 工具暴露方式

在「设置 → Agent 资源 → 集成」的 MCP 标签页添加服务器时，可以选择工具暴露方式。已有服务器沿用 Pi 的 `mcp.json` 中的 `exposure` 和逐工具的 `toolExposure`。

| 方式 | Agent 如何使用 |
| --- | --- |
| 直接调用（`direct`） | 工具随模型请求提供。该模式是设置页添加服务器时的默认值。 |
| CodeMode 脚本（`codemode`） | 启用 CodeMode 后，脚本调用工具时等待对应服务器就绪。Pi 配置省略 `exposure` 时采用此模式。 |
| 按需发现（`deferred`） | Agent 用 `tool_search` 发现工具后再调用，关闭 CodeMode 也能使用。 |

只有间接暴露工具的服务器在后台连接，首条模型请求可以先发出。设置页的连接状态来自独立探测，进入页面或手动重连时会检查服务器。

## 桌面开发热更新

在仓库根目录运行 `pnpm desktop:dev`，原命令 `pnpm dev:desktop` 也可用。Vite 处理前端热更新。保存 Server 或其工作区依赖（Core、Plugins、Storage、Platform、Protocol）的 TypeScript 源码后，开发脚本会自动编译。编译报错时，已运行的后端继续服务，修复后自动重试。

编译通过后，Electron 会重启后端子进程并复用原端口。窗口保持打开，客户端自动重连。重启期间正在生成的回复、终端和未完成的请求可能中断。修改 Electron 主进程或 preload 后仍需重新启动开发命令。
