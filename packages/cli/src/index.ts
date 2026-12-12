#!/usr/bin/env node
import { runTui } from "./tui.js";

const usage = `用法：pid <子命令>

  pid tui [Pi 参数]    打开原版 Pi TUI
  pid server          启动 Pi Desktop Server
  pid pair            为当前服务器生成一次性配对码
  pid --help           显示此帮助

运行 pid tui --help 可查看 Pi 的完整参数。`;

const [, , command, ...args] = process.argv;

try {
  switch (command) {
    case undefined:
    case "-h":
    case "--help":
      console.log(usage);
      break;
    case "tui":
      await runTui(args);
      break;
    case "server":
      await (await import("@pi-desktop/server/pid")).runPidServer(args);
      break;
    case "pair":
      await (await import("@pi-desktop/server/pid")).runPidPair(args);
      break;
    default:
      console.error(`未知命令：${command}\n\n${usage}`);
      process.exitCode = 1;
  }
} catch (error) {
  console.error(`pid：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
