import { useLingui } from "@lingui/react/macro";
import type { OpenApplication } from "@pi-desktop/protocol";
import { useQuery } from "@tanstack/react-query";
import { Code, FolderOpen, Terminal } from "lucide-react";
import { useState } from "react";
import { useConnectionCapabilities, useRpc } from "../../rpc/rpc-provider";

export const applicationsKey = ["file-open-applications"] as const;

export function useOpenFileApplications(active: boolean) {
  const rpc = useRpc();
  const localDesktop = useConnectionCapabilities().data?.nativeFolders === true;
  const catalog = useQuery({
    queryKey: applicationsKey,
    queryFn: () => rpc.request("files.openTargets", {}),
    enabled: localDesktop && active,
    staleTime: 30_000,
    retry: false,
  });
  return { localDesktop, catalog };
}

export function useOpenApplicationName() {
  const { t } = useLingui();
  return (app: OpenApplication) => {
    switch (app.id) {
      case "finder":
        return t`Finder`;
      case "explorer":
        return t`File Explorer`;
      case "file-manager":
        return t`File Manager`;
      case "terminal":
        return app.name === "Terminal" ? t`Terminal` : app.name;
      case "command-prompt":
        return t`Command Prompt`;
      default:
        return app.name;
    }
  };
}

export function OpenApplicationIcon({ app }: { app?: OpenApplication }) {
  const [failed, setFailed] = useState<string>();
  if (app?.icon && app.icon !== failed) {
    return (
      <img src={app.icon} alt="" width={14} height={14} draggable={false} onError={() => setFailed(app.icon)} />
    );
  }
  const Icon = app?.kind === "editor" ? Code : app?.kind === "terminal" ? Terminal : FolderOpen;
  return <Icon aria-hidden="true" size={14} strokeWidth={1.5} />;
}
