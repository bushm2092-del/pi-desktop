<p align="center">
  <img src="packages/web/public/pi-badge.svg" width="64" alt="Pi">
</p>

<h1 align="center">Pi Desktop</h1>

<p align="center">A desktop workspace for coding with Pi, from the first prompt to task review.<br>
和 Pi 一起写代码，从提出需求到验收任务。</p>

<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

Pi Desktop is a coding workspace for the Pi plugin ecosystem. Turn an existing chat into a task, let Pi check the result in the built-in browser, and review the work against your acceptance criteria.

## Download Pi Desktop · [v0.1.0](https://github.com/bushm2092-del/pi-desktop/releases/tag/v0.1.0)

| Platform | x64 (Intel / AMD) | ARM64 |
| --- | --- | --- |
| macOS | [Intel · DMG](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-mac-x64.dmg) | [Apple Silicon · DMG](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-mac-arm64.dmg) |
| Windows | [x64 · EXE](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-win-x64.exe) | [ARM64 · EXE](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-win-arm64.exe) |
| Linux | [x86_64 · AppImage](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-linux-x86_64.AppImage) | [ARM64 · AppImage](https://github.com/bushm2092-del/pi-desktop/releases/download/v0.1.0/pi-desktop-0.1.0-linux-arm64.AppImage) |

On a Mac, check **About This Mac** and choose Apple Silicon for M-series chips. On Linux, make the AppImage executable before opening it.

The macOS builds are ad-hoc signed and not notarized. The Windows installers are unsigned. Download `SHA256SUMS` from the release page to verify your installer.

## Features

- **Pi plugin support.** Reuse your Pi TUI settings, model credentials, sessions, and installed extensions. Manage Pi packages in the marketplace and connect skills and MCP servers.
- **Built-in browser automation inspired by Ego Lite.** Pi can open pages in a dedicated task space, inspect page structure, click controls, fill forms, and capture screenshots. Take over for steps like signing in, then hand the page back to Pi.
- **A task board for development.** Create a task or add an existing chat. Filter by project and drag cards between To do, In progress, Needs review, Done, and On hold. Open a card to pick up the conversation and inspect tool calls and code changes.
- **Automated review.** Set acceptance criteria and choose a model. A separate Pi session checks the conversation, tool results, and project files. Include a URL for browser checks. Keep the final decision yourself, or let AI approve low-risk work and request up to three rounds of fixes.
- **Code and conversation side by side.** Open diffs, files, terminals, and browser tabs beside the chat. Select text to ask a follow-up in a side chat, or branch from an earlier message to try a different implementation.

## Demo

[![Open a timer task, inspect the TypeScript reply, and approve it on the board](docs/media/pi-desktop.gif)](docs/media/pi-desktop.mp4?raw=true)

**[Watch the HD demo (MP4)](docs/media/pi-desktop.mp4?raw=true)** · [Workspace configuration (Chinese)](docs/configuration.md)

The demo follows a countdown formatter from **Needs review** to **Done**. Open the conversation, compare the examples against the acceptance criteria, then approve the task. The recording uses the shared desktop and web interface in Chinese, with a local test model supplying the answer and review.

## Run from source

We recommend Node.js 24 and pnpm 11.1.2. Pi Desktop is under active development.

```sh
git clone https://github.com/bushm2092-del/pi-desktop.git
cd pi-desktop
pnpm install --frozen-lockfile
pnpm desktop
```

On first launch, open **Settings → Models and providers**. Choose a provider and follow the prompts to sign in or enter an API key. Start a new chat, select a model, and describe your task. To work on existing code, select the project folder first.

| Command | Purpose |
| --- | --- |
| `pnpm dev:desktop` | Start the Electron app in development mode. |
| `pnpm dev` | Start the web app and local backend. Open the URL printed in the terminal. |
| `pnpm server` | Build and start the standalone server, which also serves the web app. |
| `pnpm typecheck` | Check TypeScript types across the workspace. |
| `pnpm package:desktop` | Build a desktop installer for your current platform. |

## Local data and permissions

Each chat outside a project gets its own directory under `~/.pi/workspaces/` by default. When you select a project, Pi works in that project directory. The working directory does not restrict file access. Your operating system permissions and Pi configuration determine which files the agent and terminal can access. Run tools only in projects you trust.

The Pi SDK manages conversation history, models, and credentials. Pi Desktop stores the conversation index, projects, and preferences in `~/.pi/pi-desktop.sqlite` by default. See the [configuration guide (Chinese)](docs/configuration.md) to change paths or configure remote directories.

## Interface inspiration and asset sources

Pi Desktop draws on interaction patterns from the ChatGPT desktop app, including the conversation sidebar, message actions, composer, and right-hand workspace. **Some static files and SVG icons in this project were obtained by inspecting the ChatGPT desktop app’s interface and the resources it loads.**
