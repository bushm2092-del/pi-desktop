# Web 部署与移动端发布

## 部署 Web

```sh
pnpm deploy:web
```

命令构建共享 Web 前端，通过 SSH 上传到 `learn-codex.tech` 的服务器，校验并切换 `/srv/pi-desktop-web/current`。发布后会通过 HTTPS 校验新页面和新旧入口资源。校验失败会切回上一版，已打开的 WebView 仍可加载上一版的静态资源。域名上其他路径及 Relay 使用各自的服务。

默认使用本机 SSH 配置中的 `root@39.96.68.108`。可通过 `PI_WEB_SSH_TARGET`、`PI_WEB_SSH_IDENTITY_FILE` 和 `PI_WEB_SSH_KNOWN_HOSTS_FILE` 指定部署连接。服务器需要 Python 3.12 或更新版本，且部署账号可以写入 `/srv/pi-desktop-web` 和其中的 `releases`。部署账号须能读取上一版产物。

```sh
pnpm deploy:web --check
```

这条命令构建并上传到服务器临时目录，检查上传包和当前 HTTPS 路由，保留现有线上版本。

GitHub Actions 也可以执行同一个命令。为生产 SSH 使用专门的部署账号和密钥，再在仓库的 **Settings → Secrets and variables → Actions** 设置以下配置。合并代码后，在主分支运行 **Actions → Deploy Web → Run workflow**。

| 配置 | 类型 | 内容 |
| --- | --- | --- |
| `PI_WEB_SSH_TARGET` | Variable | 部署账号和服务器地址，格式为 `账号@地址` |
| `PI_WEB_SSH_KNOWN_HOSTS` | Variable | 已核验的服务器 `known_hosts` 条目 |
| `PI_WEB_SSH_KEY` | Secret | 对应部署账号的专用 SSH 私钥 |

## 构建 Linux 服务端

在目标架构的 Debian 或 Ubuntu 上使用 Node.js 24、pnpm、`dpkg-deb` 以及 Node 原生模块编译工具（Python 3、make 和 C++ 编译器）。构建产物包含 Node.js、Pi Desktop Server 与 `pid` 命令。

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm package:server
```

在 `release/server` 中，使用 `sha256sum -c` 校验对应的 `.deb.sha256`，再安装相应架构的包。例如：

```sh
sudo apt install ./pi-desktop-server_0.1.0_amd64.deb
pid server
```

以运行服务的系统账号在另一个终端执行 `pid pair`，得到客户端添加主机所需的一次性配对码。服务器默认连接 Pi Desktop 的线上中转。要使用自建中转，通过 `pid server --relay` 指定 WSS 地址，通过 `--web` 指定二维码打开的 HTTPS 页面。线上中转需要升级到支持自动登记的版本。

## 构建移动端

| 命令 | 产物 | 环境 |
| --- | --- | --- |
| `pnpm package:android` | `release/mobile/pi-mobile-android.apk` | JDK 21、Android SDK 及所需构建工具 |
| `PI_ANDROID_ARCHITECTURES=arm64-v8a pnpm package:android` | `release/mobile/pi-mobile-android-arm64.apk` | 同上 |
| `pnpm package:ios` | `release/mobile/pi-mobile-ios.ipa` | macOS、Xcode 26、CocoaPods 和 Apple 发行签名资料 |

Android 在本地未提供签名资料时使用调试证书。要构建发行版，设置 `PI_ANDROID_REQUIRE_SIGNING=1` 并提供以下 Android 签名变量。本地也可以用 `PI_ANDROID_KEYSTORE_PATH` 指向 keystore 文件，替换 Base64 变量。每次发布使用同一份发行 keystore。旧的调试签名 APK 首次切换到发行签名时，需要先卸载调试版，安装发行版后重新扫码配对。

## GitHub Release

在仓库的 **Settings → Secrets and variables → Actions** 配置以下 Secrets。

| Secret | 内容 |
| --- | --- |
| `PI_ANDROID_KEYSTORE_BASE64` | Android 发行 keystore 文件的 Base64 |
| `PI_ANDROID_KEYSTORE_PASSWORD` | keystore 密码 |
| `PI_ANDROID_KEY_ALIAS` | 签名条目的 alias |
| `PI_ANDROID_KEY_PASSWORD` | 签名条目的密码 |
| `PI_IOS_CERTIFICATE_BASE64` | 含私钥的 Apple Distribution `.p12` 文件的 Base64 |
| `PI_IOS_CERTIFICATE_PASSWORD` | `.p12` 文件密码 |
| `PI_IOS_PROFILE_BASE64` | 对应同一证书和 `com.pidesktop.mobile` 的 App Store Connect `.mobileprovision` 文件的 Base64 |

仅发布桌面端时，不要手动推送版本标签。先确认 **Package Desktop** 的 push 构建已成功，且对应提交已合入 `main`。在 **Actions → Publish Desktop → Run workflow** 选择 `main`，输入该次构建 URL 中 `/actions/runs/` 后的数字 ID。工作流校验提交和构建来源，复用六个桌面安装包，在构建提交上创建 `v<版本>` Release 并附上 `SHA256SUMS`。发布后同步更新两份 README 的版本及下载链接。

可先手动运行 **Actions → Package Mobile** 验证签名和打包，下载两个构建产物。正式发布时，从已提交的版本创建与 `packages/desktop/package.json` 的 `version` 匹配的 `v<版本>` 标签并推送。移动端的版本和构建号由 `packages/mobile/app.json` 管理。桌面安装包、Android ARM64 APK 和 iOS IPA 构建成功后会附到同一个 GitHub Release。

iOS IPA 使用 App Store Connect 签名，下载后可提交到 App Store Connect，再通过 TestFlight 或 App Store 分发。GitHub Release 的 IPA 是签名产物下载入口。
