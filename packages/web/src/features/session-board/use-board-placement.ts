import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { MethodParams } from "@pi-desktop/protocol";
import { toast } from "@pi-desktop/ui/components/toast";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../rpc/rpc-provider";
import { threadsKey } from "../threads/queries";

export function useBoardPlacement() {
  const rpc = useRpc();
  const cache = useQueryClient();
  return useMutation({
    scope: { id: "board-placement" },
    mutationFn: (params: MethodParams<"threads.placeOnBoard">) => rpc.request("threads.placeOnBoard", params),
    onError: (error) => toast.error(errorMessage(error)),
    onSettled: () => cache.invalidateQueries({ queryKey: threadsKey }),
  });
}
