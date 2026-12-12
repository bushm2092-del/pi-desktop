import { useLingui } from "@lingui/react/macro";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogBody, DialogHeader, DialogCloseButton } from "@pi-desktop/ui/components/dialog";
import { Markdown } from "@pi-desktop/ui/components/markdown";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { Spinner } from "@pi-desktop/ui/components/spinner";
import { errorMessage } from "@/i18n/error-message";
import { useRpc } from "../../rpc/rpc-provider";
import { useKindLabels } from "./kinds";
import { InstallButton } from "./package-actions";
import type { Management } from "./use-packages";

function Trend({ name }: { name: string }) {
  const { t, i18n } = useLingui();
  const rpc = useRpc();
  const result = useQuery({
    queryKey: ["packages", "downloads", name],
    queryFn: () => rpc.request("packages.downloads", { name }),
    staleTime: 300000,
    retry: false,
  });
  if (result.isPending) return <Spinner />;
  const days = result.data;
  if (!days?.length) return <p className="text-sm text-secondary">{t`Download history unavailable`}</p>;
  const max = Math.max(1, ...days.map((d) => d.downloads));
  return (
    <figure className="rounded-xl border border-default p-3">
      <figcaption className="flex justify-between gap-2 text-sm text-secondary">
        {t`npm downloads · last month`}
        <strong className="text-default">{i18n.number(days.reduce((a, b) => a + b.downloads, 0))}</strong>
      </figcaption>
      <div className="mt-3 flex h-16 items-end gap-1">
        {days.map((d) => (
          <div
            key={d.day}
            className="flex-1 rounded-t-xs bg-(--color-text-info)"
            title={d.day + " · " + i18n.number(d.downloads)}
            style={{ height: (100 * d.downloads) / max + "%" }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs text-secondary">
        <span>{days[0]?.day}</span>
        <span>{days.at(-1)?.day}</span>
      </div>
    </figure>
  );
}
export function PackageDetail({ name, m, close }: { name: string; m: Management; close: () => void }) {
  const { t, i18n } = useLingui();
  const rpc = useRpc();
  const result = useQuery({
    queryKey: ["packages", "detail", name],
    queryFn: () => rpc.request("packages.detail", { name }),
    staleTime: 300000,
    retry: false,
  });
  const d = result.data;
  const kinds = useKindLabels();
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent className="w-[min(680px,94dvw)]">
        <DialogCloseButton />
        <DialogBody className="max-h-[85dvh]">
          <DialogHeader
            title={name}
            description={
              d ? [d.author, "v" + d.version, d.date && i18n.date(new Date(d.date))].filter(Boolean).join(" · ") : "npm"
            }
            className="break-all"
          />
          <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
            {result.isPending ? (
              <Spinner />
            ) : result.error ? (
              <Alert
                variant="danger"
                action={<Button size="sm" onClick={() => void result.refetch()}>{t`Retry`}</Button>}
              >
                {errorMessage(result.error)}
              </Alert>
            ) : (
              d && (
                <>
                  <p className="break-words text-sm">{d.description}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <InstallButton name={name} m={m} />
                    <Button variant="ghost" size="sm" asChild>
                      <a href={"https://www.npmjs.com/package/" + name} target="_blank" rel="noopener noreferrer">
                        npm
                      </a>
                    </Button>
                    {d.repository && (
                      <Button variant="ghost" size="sm" asChild>
                        <a href={d.repository} target="_blank" rel="noopener noreferrer">{t`Repository`}</a>
                      </Button>
                    )}
                    <span className="text-xs text-secondary">{t`Desktop compatibility unverified`}</span>
                  </div>
                  {d.kinds.length > 0 && (
                    <div className="text-sm text-secondary">{d.kinds.map((k) => kinds[k]).join(" · ")}</div>
                  )}
                  <Trend name={name} />
                  {d.readme ? (
                    <div className="min-w-0 break-words">
                      <Markdown variant="preview">{d.readme}</Markdown>
                    </div>
                  ) : (
                    <p className="text-secondary">{t`No README available`}</p>
                  )}
                </>
              )
            )}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
