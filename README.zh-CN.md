<p align="center">
  <img src="packages/web/public/pi-badge.svg" width="64" alt="Pi">
</p>

<h1 align="center">Pi Desktop</h1>

<p align="center">An independent desktop client for Pi, inspired by the ChatGPT desktop app.<br>
一个把 ChatGPT 桌面端的交互方式带给 Pi 的独立桌面客户端。</p>

<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>

在左侧切换项目和会话，在中间和 Pi 对话，在右侧打开它刚刚修改的文件。你可以一边看代码，一边追问实现细节，或者打开终端验证结果。

[![Pi Desktop 演示，点击查看高清 MP4](docs/media/pi-desktop.gif)](https://github.com/bushm2092-del/pi-desktop/raw/refs/heads/main/docs/media/pi-desktop.mp4)

**[观看或下载 28 秒高清演示](https://github.com/bushm2092-del/pi-desktop/raw/refs/heads/main/docs/media/pi-desktop.mp4)** · [工作区配置](docs/configuration.md) · [移动端](packages/mobile/README.md)

视频演示了一个小任务。让 Pi 为计时器写一个 TypeScript 函数，观察工具调用和流式回复，点击文件名查看源码，再切换深色主题、搜索历史消息。录制使用桌面端和 Web 端共用的真实界面与后端。模型回复由本地演示服务提供，写入文件的操作在独立工作区中实际执行。

## 可以用它做什么

- **跟进一个项目。** 选择本地目录发起对话，查看 Pi 执行的工具和文件变更。回到项目时，可以从历史会话接着做。
- **尝试另一种实现。** 从某条历史消息创建分支，保留原来的讨论过程。用轮次导航跳转到长对话中的某一轮。
- **边聊边看结果。** 在右侧标签页预览或编辑文件、查看差异、打开终端。桌面端还提供内嵌浏览器。
- **接入自己的工具。** 在设置中管理模型供应商、MCP 服务器、技能和插件。已有的 Pi 用户可以继续使用本机的 Pi 配置。

## 从源码启动

推荐使用 Node.js 24 和 pnpm 11.1.2。仓库当前处于开发阶段。

```sh
git clone https://github.com/bushm2092-del/pi-desktop.git
cd pi-desktop
pnpm install --frozen-lockfile
pnpm desktop
```

首次启动后，打开 **设置 → 模型与供应商**，选择服务商并按提示登录或配置 API Key。在新聊天中选择模型，然后输入任务。需要让 Pi 操作已有代码时，先选择对应的项目目录。

| 命令 | 用途 |
| --- | --- |
| `pnpm dev:desktop` | 启动 Electron 桌面开发环境 |
| `pnpm dev` | 启动 Web 前端和本地后端，访问终端打印的地址 |
| `pnpm server` | 构建并启动独立服务端，托管 Web 界面 |
| `pnpm typecheck` | 检查工作区 TypeScript 类型 |
| `pnpm package:desktop` | 为当前平台构建桌面安装包 |

## 本地数据与权限

普通聊天默认在 `~/.pi/workspaces/` 下创建独立目录。选择项目后，Pi 会在该项目目录工作。工作目录不提供权限隔离，Agent 和终端能访问的文件取决于本机权限和 Pi 配置。请仅在信任的项目中运行工具。

Pi SDK 管理会话历史、模型和凭据。Pi Desktop 默认使用 `~/.pi/pi-desktop.sqlite` 保存会话索引、项目和偏好。关于修改路径和配置远程目录，见[配置说明](docs/configuration.md)。

## 界面参考与资源来源

Pi Desktop 参考了 ChatGPT 桌面软件的交互方式，包括会话侧栏、消息操作、输入框和右侧工作区。**项目中的部分静态文件和 SVG 图标通过检查 ChatGPT 桌面软件的界面及其加载的资源获得。**

本项目由社区独立开发，与 OpenAI 没有官方关联。ChatGPT 和 OpenAI 的名称、商标及相关资源归各自权利人所有。仓库公开不代表第三方资源已获再分发许可。复用或分发相关资源前，请确认相应的使用权限。
