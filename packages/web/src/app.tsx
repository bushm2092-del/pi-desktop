import { ExtensionHost } from "./features/extensions/extension-host";
import type { PairingInvitation } from "@pi-desktop/platform/pairing";
import { rendererPlatform } from "@pi-desktop/platform/renderer";
import { Toaster } from "@pi-desktop/ui/components/toast";
import { TooltipProvider } from "@pi-desktop/ui/components/tooltip";
import { useChatStream } from "./features/conversation/messages";
import { CreateProjectDialog } from "./features/projects/create-project-dialog";
import { EditProjectDialog } from "./features/projects/edit-project-dialog";
import { RemoveProjectDialog } from "./features/projects/remove-project-dialog";
import { MobileWorkspace } from "./features/remote/mobile-workspace";
import { RpcProvider } from "./features/rpc/rpc-provider";
import { useGlobalShortcuts } from "./features/shortcuts/use-global-shortcuts";
import { SettingsDialog } from "./features/settings/settings-dialog";
import { useTheme } from "./features/settings/use-theme";
import { AppShell } from "./features/shell/app-shell";
import { SearchDialog } from "./features/threads/search-dialog";
import { useWorkspaceLocale } from "./i18n/use-workspace-locale";

/** 全局副作用：流式订阅、主题同步和快捷键。 */
function AppEffects() {
  useChatStream();
  useTheme();
  useWorkspaceLocale();
  useGlobalShortcuts();
  return null;
}

export function App({ initialPairing }: { initialPairing: PairingInvitation | null }) {
  const workspace = (
    <RpcProvider>
      <TooltipProvider>
        <AppEffects />
        <AppShell />
        <CreateProjectDialog />
        <EditProjectDialog />
        <RemoveProjectDialog />
        <SearchDialog />
        <SettingsDialog />
        <ExtensionHost />
        <Toaster />
      </TooltipProvider>
    </RpcProvider>
  );
  return rendererPlatform.kind === "mobile" ? (
    <MobileWorkspace initialPairing={initialPairing}>{workspace}</MobileWorkspace>
  ) : (
    workspace
  );
}
