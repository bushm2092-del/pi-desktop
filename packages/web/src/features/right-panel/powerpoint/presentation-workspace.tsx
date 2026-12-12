import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import { Alert } from "@pi-desktop/ui/components/alert";
import { Button } from "@pi-desktop/ui/components/button";
import { toast } from "@pi-desktop/ui/components/toast";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense, useMemo, useState } from "react";
import { useRpc } from "../../rpc/rpc-provider";
import type { FileTab } from "../store";
import { hasPreviousAnnotations, readAnnotations, saveAnnotations } from "./presentation-annotations";
import { readPresentation } from "./read-presentation";

const PowerPointPreview = lazy(async () => ({ default: (await import("@pi-desktop/ui/components/powerpoint-preview")).PowerPointPreview }));

function PresentationBody({ content, tab, annotationPrefix, annotationKey, reload }: {
  content: Uint8Array<ArrayBuffer>; tab: FileTab; annotationPrefix: string; annotationKey: string; reload: () => void;
}) {
  const { t } = useLingui();
  const [annotations, setAnnotations] = useState(() => readAnnotations(annotationKey));
  const [annotationError, setAnnotationError] = useState(false);
  const [olderAnnotations, setOlderAnnotations] = useState(() => hasPreviousAnnotations(annotationPrefix, annotationKey));
  const original = useMemo(() => new File([content], tab.title, {
    type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  }), [content, tab.title]);
  const share = { files: [original] };
  const canShare = navigator.canShare?.(share);
  const path = tab.path.slice(0, Math.max(tab.path.lastIndexOf("/"), tab.path.lastIndexOf("\\")) + 1);
  return <div className="relative flex h-full min-h-0">
    <PowerPointPreview content={content} title={tab.title} path={path} annotations={annotations} onAnnotationsChange={(items) => {
      setAnnotations(items);
      try { saveAnnotations(annotationKey, items); setAnnotationError(false); }
      catch { setAnnotationError(true); }
    }} onDownload={() => {
      const url = URL.createObjectURL(original);
      const link = document.createElement("a");
      link.href = url;
      link.download = tab.title;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }} onShare={canShare ? () => {
      void navigator.share(share).catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) toast.error(t`Could not share the presentation.`);
      });
    } : undefined} onReload={reload} />
    {(annotationError || olderAnnotations) && <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2 rounded-lg bg-surface p-2 text-default">
      <p role={annotationError ? "alert" : "status"}>{annotationError ? t`Annotations could not be saved on this device.` : t`This presentation changed. Annotations from earlier versions were not moved.`}</p>
      <Button size="xs" variant="ghost" onClick={() => { setAnnotationError(false); setOlderAnnotations(false); }}>{t`Dismiss`}</Button>
    </div>}
  </div>;
}

export function PresentationWorkspace({ tab, active }: { tab: FileTab; active: boolean }) {
  const { t } = useLingui();
  const rpc = useRpc();
  const { projectId, threadId, path } = tab;
  const deck = useQuery({
    queryKey: ["workspace-presentation", projectId, threadId, path], enabled: active,
    queryFn: ({ signal }) => readPresentation((offset, revision) => rpc.request("files.readPresentation", {
      projectId, threadId, path, offset, revision,
    }), signal),
    refetchOnWindowFocus: false, retry: false,
  });
  const loading = <p role="status" className="p-4 text-secondary">{t`Loading presentation…`}</p>;
  if (deck.error) return <Alert variant="danger" className="m-4" action={
    <Button size="sm" variant="outline" onClick={() => void deck.refetch()}>{t`Retry`}</Button>
  }>{errorMessage(deck.error)}</Alert>;
  if (!deck.data) return loading;
  const annotationPrefix = `pi-presentation:${JSON.stringify([projectId, threadId, path])}:`;
  const annotationKey = `${annotationPrefix}${deck.data.revision}`;
  return <Suspense fallback={loading}>
    <PresentationBody key={annotationKey} annotationPrefix={annotationPrefix} annotationKey={annotationKey}
      tab={tab} content={deck.data.content} reload={() => void deck.refetch()} />
  </Suspense>;
}
