import { errorMessage } from "@/i18n/error-message";
import type { MarkdownFileLinks, MarkdownFileTarget } from "@pi-desktop/ui/components/markdown";
import { toast } from "@pi-desktop/ui/components/toast";
import type { ProjectFilesScope } from "../../files/project-file-search";
import { useRpc } from "../../rpc/rpc-provider";
import { useRightPanelStore } from "../store";
import { FileEntryIcon } from "./file-entry-icon";
import { MarkdownFileActions } from "./markdown-file-actions";

interface MarkdownFileScope extends ProjectFilesScope {
  messageId?: string;
  documentPath?: string;
}

function relativeToDocument(path: string, documentPath?: string) {
  if (!documentPath || /^(?:\/|[a-z]:[\\/])/i.test(path)) return path;
  const separator = Math.max(documentPath.lastIndexOf("/"), documentPath.lastIndexOf("\\"));
  return documentPath.slice(0, separator + 1) + path;
}

export function useMarkdownFileLinks({ projectId, threadId, messageId, documentPath }: MarkdownFileScope): MarkdownFileLinks {
  const rpc = useRpc();
  const openFile = useRightPanelStore((state) => state.openFile);
  const resolve = (target: MarkdownFileTarget) => ({ ...target, path: relativeToDocument(target.path, documentPath) });
  const scope = { projectId, threadId };
  return {
    onOpen: (target) => {
      const { path, location } = resolve(target);
      void rpc.request("files.resolve", { ...scope, path })
        .then((file) => openFile({ ...scope, messageId, path: file.path, location }))
        .catch((error) => toast.error(errorMessage(error)));
    },
    renderIcon: ({ path }) => <FileEntryIcon name={path} directory={false} />,
    renderActions: (target) => <MarkdownFileActions scope={scope} target={resolve(target)} />,
  };
}
