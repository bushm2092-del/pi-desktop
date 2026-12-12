<p align="center">
  <img src="packages/web/public/pi-badge.svg" width="64" alt="Pi">
</p>

<h1 align="center">Pi Desktop</h1>

<p align="center">An independent desktop client for Pi, inspired by the ChatGPT desktop app.<br>
一个把 ChatGPT 桌面端的交互方式带给 Pi 的独立桌面客户端。</p>

<p align="center"><strong>English</strong> · <a href="README.zh-CN.md">简体中文</a></p>

Switch projects and conversations on the left, chat with Pi in the center, and open a file Pi just changed on the right. Ask a follow-up question while you read the code, or open a terminal to check the result.

[![Pi Desktop demo. Click to open the HD video.](docs/media/pi-desktop.gif)](https://github.com/bushm2092-del/pi-desktop/raw/refs/heads/main/docs/media/pi-desktop.mp4)

**[Watch or download the 28-second HD demo](https://github.com/bushm2092-del/pi-desktop/raw/refs/heads/main/docs/media/pi-desktop.mp4)** · [Workspace configuration (Chinese)](docs/configuration.md) · [Mobile app (Chinese)](packages/mobile/README.md)

In the demo, Pi writes a TypeScript function for a timer. Watch the tool call and streaming response, then click the filename to inspect the source, switch to dark mode, and search the conversation history.

The recording uses the interface and backend shared by the desktop and web apps, with Chinese captions. A local demo service supplies the model responses. Pi actually writes the file in a separate workspace.

## What you can do

- **Pick up where you left off.** Start a conversation in a local project folder, review tool calls and file changes, and reopen the conversation when you return.
- **Try a different approach.** Branch from an earlier message while keeping the original conversation intact. Jump to a specific turn in a long chat.
- **Check results alongside the conversation.** Preview or edit files, inspect diffs, and open a terminal in tabs on the right. The desktop app also includes an embedded browser.
- **Connect your tools.** Manage model providers, MCP servers, skills, and plugins in Settings. If you already use Pi, you can keep your local configuration.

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
