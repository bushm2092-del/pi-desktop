# Pi Desktop Relay

公网中转负责主机登记、设备配对和 WebSocket 路由。每台 Pi Desktop Server 主动发起一条 WebSocket。前端连接按主机复用，每个前端连接在 Server 内有独立的连接身份。项目、会话、模型凭据和执行环境由 Server 管理。

## GitHub Actions 打包

在仓库的 **Actions → Package Relay** 运行任务。中转、协议或打包配置更新时也会自动运行。成功后从 **Artifacts** 下载 `pi-relay-linux-x64`，其中包含部署包和 SHA-256 校验文件。

Linux x64 部署包自带 Node.js 和生产依赖，在空目录中验证并解压后可直接启动。

```bash
sha256sum -c pi-relay-linux-x64.tar.gz.sha256
tar -xzf pi-relay-linux-x64.tar.gz
./pi-relay/bin/node ./pi-relay/dist/main.js
```

服务环境变量请在部署机器上配置。应用包可以覆盖更新，SQLite 文件使用部署机器上的独立路径。

## 启动和配对

在部署中转的机器上执行 `pnpm relay`。服务默认监听 `127.0.0.1:4180`，状态保存在 `~/.pi-desktop/relay.sqlite`。部署时用 HTTPS 反向代理转发 WebSocket 的 `/agent`、`/client` 和 `/pair`。`GET /healthz` 可检查服务进程。

使用桌面端时，打开「设置 → 远程连接 → 配对手机」，确认中转和 Web 地址后点击「连接中转」。应用自动生成主机身份并在以后启动时连接。自定义桌面构建可通过 `PI_DESKTOP_DEFAULT_RELAY_URL` 和 `PI_DESKTOP_DEFAULT_MOBILE_WEB_URL` 覆盖预填地址。

在 Linux 上安装 [Pi Desktop Server 安装包](../../docs/releasing.md#构建-linux-服务端)后，用 `pid server` 启动。主机凭据在首次启动时生成并保存。使用自建中转时，运行：

```bash
pid server --relay wss://relay.example.com --web https://pi.example.com/ --name ubuntu-dev
```

Server 日志会显示中转分配的 `Pi Desktop Server ID`。保留服务器数据库和中转地址，即可在重启后继续使用同一个 ID。

已登记的桌面主机也可以在「设置 → 远程连接 → 配对手机」里申请邀请。生成的二维码包含手机可访问的 HTTPS Web 地址。

在运行 `pid server` 的主机上，用同一系统账号生成设备配对码。也可以用 `--link` 输出邀请链接，或用 `--qr` 在终端显示二维码。

```bash
pid pair
```

在客户端打开「设置 → 远程连接 → 添加主机」，填写 WSS 地址和配对码。配对码有效期为 10 分钟，只能使用一次。客户端拿到对应主机的 ID 和设备凭据后，首页运行位置菜单会显示该主机。每台设备单独生成一枚配对码。

中转管理员也可以在中转服务器上使用 `pnpm relay:pair <serverId>` 签发邀请。

客户端使用 `/client?serverId=<主机 ID>` 建立 WebSocket，随后在首条 `system.initialize` 消息里提交设备凭据。中转验证凭据和主机的绑定后才打开业务通道。凭据由客户端持久保存，中转只记录哈希，已有配对可继续使用。部署时避免在代理和应用日志中记录鉴权消息。

桌面端的「设置 → 远程连接 → 已配对设备」可查看连接状态和移除指定设备。移除后中转会立即关闭该设备的连接，旧凭据无法重连。设备重新扫码即可获得独立的新凭据。

可选环境变量：

| 变量            | 默认值                       |
| --------------- | ---------------------------- |
| `PI_RELAY_HOST` | `127.0.0.1`                  |
| `PI_RELAY_PORT` | `4180`                       |
| `PI_RELAY_DB`   | `~/.pi-desktop/relay.sqlite` |

本机测试可以使用 `ws://127.0.0.1:4180`。公网客户端使用 WSS。转发内容经过中转进程，两段 TLS 连接均在该部署入口终止。
