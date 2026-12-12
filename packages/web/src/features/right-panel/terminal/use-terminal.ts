import { errorMessage } from "@/i18n/error-message";
import { t } from "@lingui/core/macro";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import { useRpc } from "../../rpc/rpc-provider";
import { readTerminalTheme } from "./terminal-theme";

export type TerminalStatus = "starting" | "running" | "exited" | "failed";

interface UseTerminalOptions {
  projectId: string | null;
  threadId?: string;
  container: RefObject<HTMLDivElement | null>;
}

const fontFamily = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";

/**
 * 把一个 xterm 实例接到后端终端会话：输入、输出、尺寸同步，以及连接断开和进程退出的收尾。
 * 组件卸载时关闭后端终端。`restart` 在同一个画面里重新开一个会话。
 */
export function useTerminal({ projectId, threadId, container }: UseTerminalOptions) {
  const rpc = useRpc();
  const [status, setStatus] = useState<TerminalStatus>("starting");
  const [restartCount, setRestartCount] = useState(0);
  const terminalRef = useRef<Terminal | null>(null);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const terminal = new Terminal({
      fontFamily,
      fontSize: 13,
      cursorBlink: true,
      scrollback: 5000,
      allowProposedApi: false,
      theme: readTerminalTheme(element),
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(element);
    terminalRef.current = terminal;

    let disposed = false;
    let terminalId: string | null = null;
    const safeFit = () => {
      if (element.clientWidth > 0 && element.clientHeight > 0) fit.fit();
    };
    safeFit();

    const finish = (next: TerminalStatus, message: string) => {
      terminalId = null;
      setStatus(next);
      terminal.write(`\r\n\x1b[2m${message}\x1b[0m\r\n`);
    };

    const location = threadId ? { threadId } : { projectId };
    const opened = rpc
      .request("terminal.open", { ...location, cols: terminal.cols, rows: terminal.rows })
      .then((result) => {
        if (disposed) {
          void rpc.request("terminal.close", { terminalId: result.terminalId }).catch(() => undefined);
          return null;
        }
        terminalId = result.terminalId;
        setStatus("running");
        return result.terminalId;
      })
      .catch((error: unknown) => {
        if (!disposed) {
          const reason = error instanceof Error ? errorMessage(error) : t`Unknown error`;
          finish("failed", t`[Could not start terminal: ${reason}]`);
        }
        return null;
      });

    const offOutput = rpc.on("terminal.output", (event) => {
      if (event.terminalId === terminalId) terminal.write(event.data);
    });
    const offExit = rpc.on("terminal.exit", (event) => {
      if (event.terminalId === terminalId) {
        const code = event.exitCode ?? t`Unknown`;
        finish("exited", t`[Process exited with code ${code}]`);
      }
    });
    const offDisconnect = rpc.onDisconnect(() => {
      if (terminalId) finish("exited", t`[The connection to the backend closed. The terminal has ended.]`);
    });

    // 输入按顺序串联，保证开启终端之前敲的字符不会乱序或丢失。
    let queue: Promise<unknown> = opened;
    const input = terminal.onData((data) => {
      queue = queue.then(async () => {
        const id = terminalId;
        if (id) await rpc.request("terminal.input", { terminalId: id, data }).catch(() => undefined);
      });
    });

    let lastSize = "";
    const resize = terminal.onResize(({ cols, rows }) => {
      const key = `${cols}x${rows}`;
      if (key === lastSize) return;
      lastSize = key;
      void opened.then((id) => {
        if (id && id === terminalId)
          void rpc.request("terminal.resize", { terminalId: id, cols, rows }).catch(() => undefined);
      });
    });
    const observer = new ResizeObserver(safeFit);
    observer.observe(element);
    const themeObserver = new MutationObserver(() => {
      terminal.options.theme = readTerminalTheme(element);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });

    return () => {
      disposed = true;
      observer.disconnect();
      themeObserver.disconnect();
      offOutput();
      offExit();
      offDisconnect();
      input.dispose();
      resize.dispose();
      const id = terminalId;
      terminalId = null;
      if (id) void rpc.request("terminal.close", { terminalId: id }).catch(() => undefined);
      terminal.dispose();
      terminalRef.current = null;
    };
  }, [rpc, projectId, threadId, container, restartCount]);

  const restart = useCallback(() => {
    setStatus("starting");
    setRestartCount((count) => count + 1);
  }, []);
  const focus = useCallback(() => terminalRef.current?.focus(), []);
  return { status, restart, focus };
}
