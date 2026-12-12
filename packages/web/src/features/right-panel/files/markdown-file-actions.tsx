import { errorMessage } from "@/i18n/error-message";
import { useLingui } from "@lingui/react/macro";
import type { MethodResult, OpenApplicationId } from "@pi-desktop/protocol";
import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@pi-desktop/ui/components/context-menu";
import type { MarkdownFileTarget } from "@pi-desktop/ui/components/markdown";
import { toast } from "@pi-desktop/ui/components/toast";
import { useQueryClient } from "@tanstack/react-query";
import type { ProjectFilesScope } from "../../files/project-file-search";
import { useRpc } from "../../rpc/rpc-provider";
import { applicationsKey, OpenApplicationIcon, useOpenApplicationName, useOpenFileApplications } from "./open-file-applications";

async function copyText(read: () => Promise<string>) {
  if (typeof ClipboardItem === "function" && navigator.clipboard.write) {
    const content = read().then((text) => new Blob([text], { type: "text/plain" }));
    await Promise.all([content, navigator.clipboard.write([new ClipboardItem({ "text/plain": content })])]);
  } else {
    await navigator.clipboard.writeText(await read());
  }
}

export function MarkdownFileActions({ scope, target }: { scope: ProjectFilesScope; target: MarkdownFileTarget }) {
  const { t } = useLingui();
  const rpc = useRpc();
  const cache = useQueryClient();
  const { localDesktop, catalog } = useOpenFileApplications(true);
  const nameOf = useOpenApplicationName();
  const apps = catalog.data?.apps ?? [];
  const code = apps.find(({ id }) => id === "vscode") ?? apps.find(({ id }) => id === "vscode-insiders");
  const name = code && nameOf(code);
  const fileManager = apps.find(({ kind }) => kind === "file-manager");
  const params = { ...scope, path: target.path };

  const run = (action: () => Promise<unknown>) => {
    void action().catch((error) => toast.error(errorMessage(error)));
  };
  const openIn = (app: OpenApplicationId) => run(async () => {
    await rpc.request("files.openIn", { ...params, app, location: target.location });
    cache.setQueryData<MethodResult<"files.openTargets">>(applicationsKey, (current) =>
      current ? { ...current, preferred: app } : undefined,
    );
  });

  return (
    <>
      {localDesktop && code && name && (
        <ContextMenuItem icon={<OpenApplicationIcon app={code} />} onSelect={() => openIn(code.id)}>
          {t`Open in ${name}`}
        </ContextMenuItem>
      )}
      {localDesktop && (
        <ContextMenuSub>
          <ContextMenuSubTrigger disabled={!apps.length && !catalog.error}>{t`Open with`}</ContextMenuSubTrigger>
          <ContextMenuSubContent>
            {catalog.error && <ContextMenuItem disabled>{errorMessage(catalog.error)}</ContextMenuItem>}
            {apps.map((app) => (
              <ContextMenuItem key={app.id} icon={<OpenApplicationIcon app={app} />} onSelect={() => openIn(app.id)}>
                {nameOf(app)}
              </ContextMenuItem>
            ))}
          </ContextMenuSubContent>
        </ContextMenuSub>
      )}
      <ContextMenuSeparator />
      {localDesktop && <ContextMenuItem onSelect={() => run(() => rpc.request("files.saveAs", params))}>{t`Save as…`}</ContextMenuItem>}
      <ContextMenuItem onSelect={() => run(() => copyText(async () => (await rpc.request("files.resolve", params)).path))}>
        {t`Copy path`}
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => run(() => copyText(async () => {
        const file = await rpc.request("files.read", params);
        if (!file.revision) throw new Error(t`Only complete text files can be copied.`);
        return file.content;
      }))}>
        {t`Copy file contents`}
      </ContextMenuItem>
      {localDesktop && (
        <ContextMenuItem onSelect={() => run(() => rpc.request("files.reveal", params))}>
          {fileManager?.id === "finder" ? t`Show in Finder` : t`Show in file manager`}
        </ContextMenuItem>
      )}
    </>
  );
}
