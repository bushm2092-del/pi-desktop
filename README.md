<p align="center">
  <img src="packages/web/public/pi-badge.svg" width="64" alt="Pi">
</p>

<h1 align="center">Pi Desktop</h1>

<p align="center">A desktop workspace for coding with Pi, from the first prompt to task review.<br>
和 Pi 一起写代码，从提出需求到验收任务。</p>

<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

Pi Desktop brings your Pi conversations, project files, terminal, and task board into one workspace. Open a project and ask Pi to make a change. While you check the diff, select part of the reply to ask a question in a side chat without interrupting the original task.

[![Open a timer task, inspect the TypeScript reply, and approve it on the board](docs/media/pi-desktop.gif)](docs/media/pi-desktop.mp4?raw=true)

**[Watch the HD demo (MP4)](docs/media/pi-desktop.mp4?raw=true)** · [Workspace configuration (Chinese)](docs/configuration.md) · [Mobile setup (Chinese)](packages/mobile/README.md)

The demo follows a countdown formatter from **Needs review** to **Done**. Open the conversation, compare the examples against the acceptance criteria, then approve the task. The recording uses the shared desktop and web interface in Chinese, with a local test model supplying the answer and review.

## What you can do

- **Turn chats into tasks.** Create a task or add an existing conversation to the board. Filter by project, search by title or preview, and drag cards to change their status or order.
- **Choose who signs off.** Review the work yourself, get a recommendation from a separate Pi session, or let AI approve low-risk work and request up to three rounds of fixes. Set acceptance criteria and choose a review model for each task.
- **Explore alternatives.** Ask about a selected passage in a side chat that inherits the conversation context, or branch from an earlier message to try another implementation.
- **Check the result.** Open files, edit code, inspect diffs, and run commands in tabs beside the chat. The desktop app also includes an embedded browser.
- **Keep your Pi setup.** Reuse local Pi models, credentials, and session history. Manage providers, MCP servers, skills, and plugins in Settings.
- **Continue on another device.** Open the web client or pair Pi Mobile by QR code through a configured [relay](packages/relay/README.md). Projects and sessions stay on the Pi host.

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

Pi Desktop is an independent community project with no official affiliation with OpenAI. The ChatGPT and OpenAI names, trademarks, and related assets belong to their respective rights holders. Public access to this repository does not grant permission to redistribute third-party assets. Check the applicable permissions before reusing or distributing those assets.
