import { useLingui } from "@lingui/react/macro";
import { Button } from "@pi-desktop/ui/components/button";
import { toast } from "@pi-desktop/ui/components/toast";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../rpc/rpc-provider";

export function EditorChoice({ threadId, id, terminal }: { threadId: string; id: string; terminal: boolean }) {
  const { t } = useLingui();
  const rpc = useRpc();
  return (
    <>
      {!terminal && (
        <span className="me-auto text-xs text-secondary">{t`An extension requires the Pi terminal editor for its custom input features.`}</span>
      )}
      <Button
        variant={terminal ? "ghost" : "outline"}
        title={terminal ? t`Pi terminal editor is active. Desktop mentions are unavailable.` : undefined}
        size="xs"
        onClick={() =>
          void rpc
            .request("extensions.editorMode", { threadId, id, terminal: !terminal })
            .catch((e) => toast.error(errorMessage(e)))
        }
      >
        {terminal ? t`Use desktop editor` : t`Use Pi terminal editor`}
      </Button>
    </>
  );
}
