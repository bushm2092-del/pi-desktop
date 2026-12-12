import { useState } from "react";
import { useCopyToClipboard } from "@pi-desktop/ui/lib/use-copy-to-clipboard";

export function useIconClipboard() {
  const { copy, copied } = useCopyToClipboard();
  const [status, setStatus] = useState<{ name: string; failed: boolean }>();

  async function copySnippet(snippet: string, name: string) {
    try {
      await copy(snippet);
      setStatus({ name, failed: false });
    } catch {
      setStatus({ name, failed: true });
    }
  }

  const copiedName = copied && !status?.failed ? status?.name : undefined;
  return {
    copySnippet,
    copiedName,
    message: status?.failed ? "复制失败，请手动复制。" : copiedName ? `已复制 ${copiedName} 的导入语句` : "",
  };
}
