import type { ExportFormat } from "@pi-desktop/protocol";
import { useConnectionCapabilities, useRpc } from "../rpc/rpc-provider";

export const exportFormats = { markdown: "Markdown", html: "HTML", jsonl: "JSONL" } satisfies Record<
  ExportFormat,
  string
>;

export function useExportThread() {
  const rpc = useRpc();
  const { data: capabilities } = useConnectionCapabilities();
  return async (threadId: string, format: ExportFormat) => {
    const { filename, content, canceled } = await rpc.request("threads.export", {
      threadId,
      format,
      native: capabilities?.nativeFolders,
    });
    if (content !== undefined) {
      const url = URL.createObjectURL(new Blob([content], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return !canceled;
  };
}
