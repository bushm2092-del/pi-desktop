<p align="center">
  <img src="packages/web/public/pi-badge.svg" width="64" alt="Pi">
</p>

<h1 align="center">Pi Desktop</h1>

<p align="center">A desktop workspace for coding with Pi, from the first prompt to task review.<br>
和 Pi 一起写代码，从提出需求到验收任务。</p>

<p align="center"><a href="README.md">English</a> · <strong>简体中文</strong></p>

Pi Desktop 是兼容 Pi 插件体系的桌面编程工作区。你可以把已有会话放上任务看板，让 Pi 写代码、在内置浏览器里验证页面，再按你写的验收标准审核结果。

## 下载桌面端 · [v0.1.0](https://github.com/bushm2092-del/pi-desktop/releases/tag/v0.1.0)

| 系统 | x64 (Intel / AMD) | ARM64 |
| --- | --- | --- |
| macOS | [Intel · DMG](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-mac-x64.dmg) | [Apple Silicon · DMG](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-mac-arm64.dmg) |
| Windows | [x64 · EXE](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-win-x64.exe) | [ARM64 · EXE](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-win-arm64.exe) |
| Linux | [x86_64 · AppImage](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-linux-x86_64.AppImage) | [ARM64 · AppImage](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-linux-arm64.AppImage) |

Mac 用户可在「关于本机」查看芯片：M 系列选 Apple Silicon。Linux 下载后需给 AppImage 添加执行权限。

macOS 版采用临时签名，未经 Apple 公证；Windows 版未签名。可在发布页下载 `SHA256SUMS` 校验安装包。

## 核心功能

- **兼容 Pi 插件体系。** 沿用 Pi TUI 的配置、模型凭据、会话和已安装的扩展。在插件市场管理 Pi 包，也可以接入 Skills 和 MCP 服务。
- **内置 Ego Lite 式浏览器自动化。** Pi 可以在独立的浏览器任务空间里打开页面、读取页面结构、点击、填写表单和截图。遇到登录等需要你操作的步骤，可以先接管页面，完成后再交给 Pi 继续。
- **在任务看板上推进开发。** 新建任务或把已有会话加入看板。按项目筛选，在「待办」「进行中」「待确认」「已完成」「搁置」之间拖动卡片。打开卡片就能回到对应会话，查看工具调用和代码变更。
- **按验收标准自动审核。** 指定审核模型，让独立的 Pi 会话检查对话、工具结果和项目文件。提供页面地址后还可以进行浏览器验收。选择「AI 仅建议」由你决定是否通过，或让 AI 自动通过低风险任务、发回修改，最多自动修正三轮。
- **边写边验证。** 在对话旁打开代码差异、文件编辑器、终端和浏览器。选中回复中的一段话即可在侧聊里追问，也可以从历史消息创建分支，尝试另一种实现。

## 演示

[![从看板打开倒计时任务，查看 TypeScript 实现并确认通过](docs/media/pi-desktop.gif)](docs/media/pi-desktop.mp4?raw=true)

**[观看高清演示（MP4）](docs/media/pi-desktop.mp4?raw=true)** · [工作区配置](docs/configuration.md)

演示从「待确认」中的倒计时任务开始：打开会话查看格式化函数，对照验收标准检查边界示例，点击「通过」，任务就会移到「已完成」。视频录制自桌面端和 Web 端共用的界面，回答和审核建议由本地测试模型提供。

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
