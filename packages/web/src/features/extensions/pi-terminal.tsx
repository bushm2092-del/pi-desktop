import { useLingui } from "@lingui/react/macro";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@pi-desktop/ui/components/dialog";
import { toast } from "@pi-desktop/ui/components/toast";
import type { ExtensionState } from "@pi-desktop/protocol";
import { errorMessage } from "@/i18n/error-message";
import { readTerminalTheme } from "../right-panel/terminal/terminal-theme";
import { useRpc } from "../rpc/rpc-provider";

// Preserve SGR styles only. Extension frames are display data, never terminal commands.
function frameLine(line: string) {
  return line.replace(/\x1b\[[0-9:;]*m|[\x00-\x1f\x7f-\x9f]/g, (token) => (token.length > 1 ? token : ""));
}

export function PiTerminal({
  threadId,
  id,
  lines,
  columns,
  onSubmit,
  onKey,
  visible = true,
}: {
  threadId: string;
  id?: string;
  lines: string[];
  columns: number;
  onSubmit?: (text: string) => void;
  onKey?: (e: KeyboardEvent) => boolean;
  visible?: boolean;
}) {
  const rpc = useRpc();
  const element = useRef<HTMLDivElement>(null);
  const terminal = useRef<Terminal | null>(null);
  const actions = useRef({ onSubmit, onKey });
  actions.current = { onSubmit, onKey };
  useEffect(() => {
    const root = element.current!;
    const term = new Terminal({
      cols: 80,
      rows: 1,
      minimumContrastRatio: 4.5,
      scrollback: 0,
      fontSize: 13,
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
      theme: readTerminalTheme(root),
      disableStdin: !id,
      allowTransparency: true,
    });
    terminal.current = term;
    term.open(root);
    term.attachCustomKeyEventHandler((event) => {
      if (event.type === "keydown" && actions.current.onKey?.(event)) return false;
      return true;
    });
    if (id)
      term.onData((data) => {
        void rpc
          .request("extensions.input", { threadId, id, data })
          .then(({ submit }) => {
            if (terminal.current === term && submit !== undefined) actions.current.onSubmit?.(submit);
          })
          .catch((e) => toast.error(errorMessage(e)));
      });
    const resize = new ResizeObserver(() => {
      const width = root.clientWidth;
      const cell = root.querySelector(".xterm-screen")?.getBoundingClientRect().width;
      if (!id || !width || !cell) return;
      const columns = Math.max(12, Math.min(300, Math.floor((width * term.cols) / cell)));
      const rows = Math.max(3, Math.min(100, Math.floor((window.innerHeight * 0.6) / 16)));
      void rpc.request("extensions.viewport", { threadId, columns, rows }).catch(() => {});
    });
    if (visible && id) resize.observe(root);
    return () => {
      resize.disconnect();
      terminal.current = null;
      term.dispose();
    };
  }, [id, rpc, threadId, visible]);
  useEffect(() => {
    const term = terminal.current!;
    term.resize(columns, Math.max(1, lines.length));
    term.write("\x1b[?25l\x1b[?7l\x1b[H\x1b[2J" + lines.map(frameLine).join("\x1b[0m\r\n") + "\x1b[0m");
  }, [lines, columns, id, rpc, threadId, visible]);
  useEffect(() => {
    if (id && visible) terminal.current?.focus();
  }, [id, visible]);
  return <div ref={element} className="min-w-0 w-full overflow-auto" data-pi-terminal={id ?? "display"} />;
}

export function PiOverlay({ state, screen }: { state: ExtensionState; screen: NonNullable<ExtensionState["screen"]> }) {
  const rpc = useRpc();
  const { t } = useLingui();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open)
          void rpc
            .request("extensions.input", { threadId: state.threadId, id: screen.id, data: null })
            .catch((e) => toast.error(errorMessage(e)));
      }}
    >
      <DialogContent
        className="w-[min(820px,94dvw)] max-h-[90dvh] overflow-auto p-4"
        onEscapeKeyDown={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => event.preventDefault()}
      >
        <DialogTitle className="text-sm">{state.title || t`Pi extension`}</DialogTitle>
        <DialogDescription className="sr-only">{t`Pi extension`}</DialogDescription>
        <PiTerminal threadId={state.threadId} id={screen.id} lines={screen.lines} columns={state.columns} />
      </DialogContent>
    </Dialog>
  );
}
