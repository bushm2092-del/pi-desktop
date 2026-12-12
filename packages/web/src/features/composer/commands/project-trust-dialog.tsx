import { useLingui } from "@lingui/react/macro";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { errorMessage } from "@/i18n/error-message";
import {
  Dialog,
  DialogCloseButton,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@pi-desktop/ui/components/dialog";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { useRpc } from "../../rpc/rpc-provider";
import { useRemoteHosts } from "../../remote/remote-hosts";

export function ProjectTrustDialog({
  projectId,
  threadId,
  onClose,
}: {
  projectId: string;
  threadId?: string;
  onClose(): void;
}) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const remote = useRemoteHosts((state) => state.activeKey !== null);
  const scope = { projectId, threadId };
  const query = useQuery({
    queryKey: ["project-trust", projectId, threadId],
    queryFn: () => rpc.request("projects.trust", scope),
    staleTime: 0,
  });
  const save = useMutation({
    mutationFn: (trusted: boolean) => rpc.request("projects.trust", { ...scope, trusted }),
    onSuccess: async (result) => {
      cache.setQueryData(["project-trust", projectId, threadId], result);
      await Promise.all(
        ["composer-commands", "skills", "mcp", "models"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
      onClose();
    },
  });
  const error = save.error ?? query.error;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[min(490px,calc(100dvw-32px))]">
        <div className="flex flex-col gap-3 p-5">
          <DialogTitle className="pe-8">{t`Pi project trust`}</DialogTitle>
          <DialogCloseButton />
          <DialogDescription>{t`Pi loads project configuration and project resources from trusted folders.`}</DialogDescription>
          {query.data && (
            <>
              <p className="break-all text-sm text-default">{query.data.cwd}</p>
              <p className="text-sm text-tertiary">
                {query.data.trusted ? t`This folder is trusted` : t`This folder is untrusted`}
              </p>
              {remote ? (
                <p className="text-sm text-tertiary">{t`Change trust on the computer running Pi.`}</p>
              ) : (
                <div className="flex justify-end gap-2">
                  <Button
                    disabled={save.isPending}
                    onClick={() => save.mutate(false)}
                  >{t`Do not trust`}</Button>
                  <Button
                    variant="solid"
                    color="primary"
                    disabled={save.isPending}
                    onClick={() => save.mutate(true)}
                  >{t`Trust folder`}</Button>
                </div>
              )}
            </>
          )}
          {error && (
            <Alert variant="danger">
              {errorMessage(error)}
            </Alert>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
