# Pi Desktop 移动端

移动端使用 Expo SDK 58 和 React Native 0.88。iOS 和 Android 通过 WebView 加载 `packages/web` 的 Vite 构建产物。`packages/platform` 负责识别三端环境，定义桌面桥接、扫码消息、配对链接格式与共用的主题和打开链接接口。移动 WebView 沿用现有 Web 主题，窄屏的布局覆盖通过 `<html data-pi-client="mobile">` 生效。

## 部署

1. 运行 `pnpm deploy:web` 发布到 `learn-codex.tech/pi/`。自托管时运行 `pnpm build:web`，用 HTTPS 静态站点托管 `packages/web/dist`。配对时填写可直接访问的完整页面地址。
2. 按 [Relay 部署说明](../relay/README.md) 配置 WSS 中转，让运行 Pi 的设备注册到中转并记下 Server ID。
3. 运行 `pnpm package:android`，把 `release/mobile/pi-mobile-android.apk` 交给 Android 使用者安装。构建机需要 JDK、Android SDK 和 Expo SDK 58 对应的构建工具。

## 邀请一台设备

在要连接的 Pi Desktop 桌面端打开「设置 → 远程连接 → 配对手机」。首次确认预填的 WSS 中转地址和 HTTPS Web 地址后，点击「连接中转」。桌面端会保存地址和自动生成的主机凭据，每次启动自动连接。点击「生成二维码」即可邀请手机。对于 Linux 服务端，在运行 `pid server` 的机器上执行 `pid pair --qr`。使用者在手机上打开 Pi Mobile，选择「扫描配对二维码」，扫码后 App 自动配对并进入工作区。

Relay 管理员也能在运行 Relay 的机器上，用同一份 `PI_RELAY_DB` 配置把二维码写成可分享的 PNG。

```sh
pnpm build:relay
pnpm relay:pair "$PI_SERVER_ID" \
  --web https://pi.example.com/ \
  --relay wss://relay.example.com/ \
  --out invite.png
```

省略 `--out` 可在终端显示二维码。手机上收到邀请时，可把 `--out invite.png` 换成 `--link`，发送生成的链接，使用者在 App 内选择「粘贴配对链接」。在 Relay 部署包中可把 `pnpm relay:pair` 换成 `./pi-relay/bin/node ./pi-relay/dist/pair.js`。

每份邀请有效 10 分钟且只能使用一次。每台设备分别生成邀请。配对后，手机会记住 Web 地址和已选主机。之后可从「设置 → 远程连接」配对其他主机。

配对设备拥有目标 Pi 主机对远程客户端提供的工作区访问权限，可以使用该主机上的项目、会话和运行能力。同一主机上的数据由该主机管理。用邀请共享前，确认接收人可以访问该工作区。

## 本地开发和打包

```sh
pnpm mobile
pnpm mobile:android
pnpm mobile:ios
pnpm --filter @pi-desktop/mobile build
pnpm package:android
pnpm package:ios
```

`pnpm mobile` 启动 Metro，可使用对应 SDK 的 Expo Go。`mobile:android` 和 `mobile:ios` 构建并启动原生开发版本。发行 APK、iOS IPA 和 GitHub Release 的配置见 [Web 部署与移动端发布](../../docs/releasing.md)。
