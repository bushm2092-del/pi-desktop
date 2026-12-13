<p align="center">
  <img src="packages/web/public/pi-badge.svg" width="64" alt="Pi">
</p>

<h1 align="center">Pi Desktop</h1>

<p align="center">A desktop workspace for coding with Pi, from the first prompt to task review.<br>
和 Pi 一起写代码，从提出需求到验收任务。</p>

<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>

Pi Desktop 把 Pi 会话、项目文件、终端和任务看板放在同一个工作区。打开项目，让 Pi 修改代码，然后在右侧查看差异。遇到不明白的地方，选中回复中的一段话就能在侧聊里追问，不打断原来的任务。

[![从看板打开倒计时任务，查看 TypeScript 实现并确认通过](docs/media/pi-desktop.gif)](docs/media/pi-desktop.mp4?raw=true)

**[观看高清演示（MP4）](docs/media/pi-desktop.mp4?raw=true)** · [工作区配置](docs/configuration.md) · [移动端配对](packages/mobile/README.md)

演示从「待确认」中的倒计时任务开始：打开会话查看格式化函数，对照验收标准检查边界示例，点击「通过」，任务就会移到「已完成」。视频录制自桌面端和 Web 端共用的界面，回答和审核建议由本地测试模型提供。

## 可以用它做什么

- **把会话变成任务。** 在看板上新建任务，或从会话菜单把已有对话加入看板。按项目筛选、搜索标题和摘要，拖动卡片调整顺序或切换状态。
- **决定如何验收。** 可以自己审核，让独立的 Pi 会话给出建议，或让 AI 自动通过低风险任务、发回修改（最多三轮）。每个任务都能单独填写验收标准、选择审核模型。
- **沿着不同思路探索。** 选中一段回复，在继承上下文的侧聊里追问；想尝试另一种实现时，从历史消息创建分支，保留原来的对话。
- **边聊边验证。** 在右侧标签页预览和编辑文件、查看代码差异、打开终端运行命令。桌面端还可以用内嵌浏览器查看页面。
- **沿用 Pi 环境。** 复用本机 Pi 的模型、凭据和会话历史，在设置中管理供应商、MCP 服务器、技能和插件。
- **换设备接着做。** 在浏览器中打开 Web 端，或配置[中转服务](packages/relay/README.md)后用 Pi Mobile 扫码配对。项目和会话仍由运行 Pi 的主机管理。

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
